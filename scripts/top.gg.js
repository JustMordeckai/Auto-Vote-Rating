async function vote(first) {
    if (first === false) return

    let finished = false
    let timer1, timer2, reloadTimer
    function finish(request) {
        if (finished) return
        finished = true
        clearInterval(timer1)
        clearInterval(timer2)
        clearTimeout(reloadTimer)
        if (request) chrome.runtime.sendMessage(request)
    }

    let countAlreadyVoted = 0
    timer1 = setInterval(() => {
        try {
            const result = findElement('h1, h2, h3, p, [role="alert"], [role="status"]', ['thanks for voting', 'already voted', 'something went wrong'])
            if (result != null) {
                if (result.textContent.toLowerCase().includes('thanks for voting')) {
                    finish({successfully: true})
                } else if (result.textContent.toLowerCase().includes('already voted')) {
                    if (countAlreadyVoted > 15) {
                        finish({later: true})
                    } else {
                        countAlreadyVoted = countAlreadyVoted + 1
                    }
                } else {
                    const request = {}
                    request.message = result.parentElement.textContent
                    if (request.message.includes('Something went wrong while trying to vote')) {
                        request.ignoreReport = true
                    }
                    finish(request)
                }
            }
        } catch (e) {
            finish()
            throwError(e)
        }
    }, 1000)

    // TODO этот костыль сделан из-за того что сайт сначало показывает что вот голосуй, а потом через несколько секунд пишет "Вы уже голосовали"
    await wait(Math.floor(Math.random() * (15000 - 10000) + 10000))
    if (finished) return

    timer2 = setInterval(() => {
        try {
            const vote = findElement('button', ['vote'])
            if (!vote) {
                const loginRequired = [...document.querySelectorAll('h1, h2, h3, [role="heading"]')].some(heading =>
                    heading.textContent.trim() === 'You must be logged in to vote.')
                if (!loginRequired) return

                const login = [...document.querySelectorAll('button:enabled')].find(button =>
                    button.textContent.trim() === 'Login' && isVisibleElement(button))
                if (!login) return

                finish()
                login.click()
                return
            }
            if (!vote.disabled) {
                for (let i = 0; i < 20; i++) {
                    triggerMouseEvent(document, 'mousedown')
                    triggerMouseEvent(document, 'mousemove')
                }
                function triggerMouseEvent(node, eventType) {
                    const clickEvent = document.createEvent('MouseEvents')
                    clickEvent.initEvent(eventType, true, true)
                    node.dispatchEvent(clickEvent)
                }

                vote.click()
                clearInterval(timer2)
            }
        } catch (e) {
            finish()
            throwError(e)
        }
    }, 1000)

    // TODO иногда сайт просто зависает на "You must be logged in to vote." или "You will be able to vote after this ad.", просто втупую через некоторое время перезагружаем страницу
    reloadTimer = setTimeout(() => {
        document.location.reload()
    }, Math.floor(Math.random() * (300000 - 420000) + 420000))
}

function findElement(selector, text) {
    for (const element of document.querySelectorAll(selector)) {
        for (const t of text) {
            if (element.textContent.toLowerCase().includes(t)) {
                return element
            }
        }
    }
}