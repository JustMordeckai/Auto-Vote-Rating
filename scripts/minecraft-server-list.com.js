//Фикс-костыль двойной загрузки (для Rocket Loader)
if (typeof loaded2 === 'undefined') {
    // noinspection ES6ConvertVarToLetConst
    var loaded2 = true
    // noinspection ES6ConvertVarToLetConst
    var submitted = false
    runVote()
}

async function vote(first) {
    // The redesigned page (/server/<id>/#vote) votes through AJAX and gets the Turnstile token by itself on submit
    const form = document.getElementById('m-voteform')
    if (form != null) {
        // vote() is called again once the site has written the Turnstile token into the form
        if (submitted || first === false) return

        const project = await getProject()
        form.querySelector('input[name="ignnn"]').value = project.nick
        // Never send a review along with the vote
        const reviewToggle = form.querySelector('input[name="leaveReviewCheckbox"]')
        if (reviewToggle != null) reviewToggle.checked = false

        submitted = true
        form.requestSubmit()
        return
    }

    // The classic design, still offered by the site
    const voteBtn = document.querySelector('#voteButton');
    const playerInput = document.querySelector('#ignnn');

    if (voteBtn && voteBtn.disabled) {
        await new Promise(resolve => {
            const timer = setInterval(()=>{
                try {
                    if (!document.querySelector('#voteButton').disabled) {
                        clearInterval(timer)
                        resolve()
                    }
                } catch (e) {
                    clearInterval(timer)
                    throwError(e)
                }
            }, 1000)
        })
    }

    if (first === false) return

    const project = await getProject()

    if (playerInput) {
        playerInput.value = project.nick;
    }

    if (voteBtn) {
        voteBtn.click();
    } else {
        chrome.runtime.sendMessage({errorVoteNoElement: 'Vote form not found'})
    }
}

function runVote() {
    const timer2 = setInterval(()=>{
        try {
            // Redesigned page: the form is swapped for a thank you panel, errors show above the form
            const done = document.querySelector('#vote .m-sp-vote-done')
            if (done != null && !done.hidden) {
                clearInterval(timer2)
                chrome.runtime.sendMessage({successfully: true})
                return
            }
            const error = document.querySelector('#vote .m-sp-vote-error')
            if (error != null && !error.hidden && error.textContent.trim().length > 0) {
                clearInterval(timer2)
                reportMessage(error.textContent.trim())
                return
            }

            if (document.querySelector('#voteerror > font') != null) {
                const message = document.querySelector('#voteerror > font').textContent.trim()
                if (message.includes('Please Wait')) return
                clearInterval(timer2)
                reportMessage(message)
            }
        } catch (e) {
            clearInterval(timer2)
            throwError(e)
        }
    }, 1000)
}

function reportMessage(message) {
    if (message.includes('Vote Registered') || message.includes('Vote saved. But could not connect to Votifier')) {
        if (message.includes('Vote saved. But could not connect to Votifier')) {
            chrome.runtime.sendMessage({successfully: message})
        } else {
            chrome.runtime.sendMessage({successfully: true})
        }
    } else if (message.toLowerCase().includes('already voted')) {
        chrome.runtime.sendMessage({later: true})
    } else {
        const request = {message}
        if (message.toLowerCase().includes('not a valid playername') || message.includes('verification expired due to timeout') || message.includes('Playername can not be empty') || message.includes('Your name is to short') || message.includes('cannot verify your vote due to a low browser score') || message.includes('with the Anti Spam check') || message.includes('reload the page')) {
            request.ignoreReport = true
        }
        chrome.runtime.sendMessage(request)
    }
}
