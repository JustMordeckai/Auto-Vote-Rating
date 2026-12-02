async function vote(first) {

    // И ещё более наитупейший костыль дожидающийся загрузки сайта
    // Мы иногда получаем просто пустую страницу без ничего
    // даже нет иконки обозначающей что что-то загружается (настолько говно код на сайте)
    // нам ничего не остаётся кроме как подождать что-то?
    if (document.querySelector('#__next main')?.getElementsByTagName('*')?.length < 50) {
        await new Promise(resolve => {
            const timer = setInterval(() => {
                if (document.querySelector('#__next main')?.getElementsByTagName('*')?.length > 50) {
                    clearInterval(timer)
                    resolve()
                }
            }, 100)
        })
    }

    //А это ещё один костыль дожидающий загрузки сайта
    if (document.querySelector('#__next h2')?.textContent.includes('Application error')) {
        await new Promise(resolve => {
            const timer = setInterval(() => {
                if (!document.querySelector('#__next h2')?.textContent.includes('Application error')) {
                    clearInterval(timer)
                    resolve()
                }
            }, 100)
        })
    }

    //Дожидаемся полной загрузки сайта
    if (document.querySelector('img[alt="loader side"]')) {
        await new Promise(resolve => {
            const timer = setInterval(() => {
                if (!document.querySelector('img[alt="loader side"]')) {
                    clearInterval(timer)
                    resolve()
                }
            }, 100)
        })
    }

    if (document.querySelector('.ant-result')) {
        if (document.querySelector('.ant-result').innerText.trim().includes('404') && document.querySelector('.ant-result').innerText.trim().includes('not found')) {
            const request = {}
            request.message = document.querySelector('.ant-result').innerText.trim()
            request.ignoreReport = true
            request.retryCoolDown = 21600000
            chrome.runtime.sendMessage(request)
            return
        }
    }

    const project = await getProject()

    // The vote window is rendered a moment after the click, and its Vote button stays disabled until a nick is typed
    const openButton = await waitForElement('button#vote-button')
    if (openButton == null) {
        chrome.runtime.sendMessage({errorVoteNoElement: 'Vote button not found'})
        return
    }
    openButton.click()
    const textInputRef = await waitForElement('div.ant-modal-body input[type="text"]')
    if (textInputRef == null) {
        // An ad blocker detected by the site replaces the nick field with a Microsoft login
        const adBlockNotice = [...document.querySelectorAll('div.ant-modal-body span')].find(span => span.textContent.includes('using an ad blocker'))
        if (adBlockNotice != null) {
            chrome.runtime.sendMessage({message: adBlockNotice.textContent.trim(), ignoreReport: true})
        } else {
            chrome.runtime.sendMessage({errorVoteNoElement: 'Vote window not found'})
        }
        return
    }

    // The field is a React controlled input, its value has to go through the native setter to be seen
    const prototypeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    prototypeValueSetter.call(textInputRef, project.nick)
    textInputRef.dispatchEvent(new Event('input', { bubbles: true }))

    const voteButton = await waitForElement('div.ant-modal-body button[aria-label="Vote for the Server"]:not([disabled]), div.ant-modal-body button.ant-btn-primary:not([disabled])')
    if (voteButton == null) {
        chrome.runtime.sendMessage({errorVoteNoElement: 'Vote button not found or still disabled'})
        return
    }
    voteButton.click()
}

function waitForElement(selector, ticks = 30) {
    return new Promise(resolve => {
        let count = 0
        const timer = setInterval(() => {
            const element = document.querySelector(selector)
            if (element != null || ++count >= ticks) {
                clearInterval(timer)
                resolve(element)
            }
        }, 500)
    })
}

const timer = setInterval(() => {
    const message = document.querySelector('div.ant-notification')?.innerText
    if (message) {
        const request = {}
        request.message = message
        if (request.message.includes('Thank you for voting')) {
            clearInterval(timer)
            chrome.runtime.sendMessage({successfully: true})
        } else if (request.message.includes('can vote for this server once per day') || request.message.includes('can vote for this server again tomorrow in')) {
            clearInterval(timer)
            chrome.runtime.sendMessage({later: true})
        } else {
            clearInterval(timer)
            if (request.message.includes('Google ReCaptcha Failure')) {
                request.ignoreReport = true
            }
            chrome.runtime.sendMessage(request)
        }
    }
}, 1000)