const TOS_DIALOG_SELECTOR = 'div[role="dialog"]:not([class*="fc-"])'

let submitted = false

async function vote(first) {
    // After the redesign the vote result is a section.sv-result: .is-success after a vote, .is-waiting until the next reset
    const result = document.querySelector('.sv-result')
    if (result != null) {
        const text = result.textContent.toLowerCase()
        // The success page may also mention that the user voted today, so the thanks come first
        if (text.includes('thanks for') || text.includes('thank you for')) {
            chrome.runtime.sendMessage({successfully: nextVoteTime() ?? true})
        } else if (text.includes('voted today') || text.includes('already voted') || result.classList.contains('is-waiting')) {
            chrome.runtime.sendMessage({later: nextVoteTime() ?? true})
        } else if (result.classList.contains('is-success')) {
            chrome.runtime.sendMessage({successfully: nextVoteTime() ?? true})
        } else {
            chrome.runtime.sendMessage({message: result.innerText.trim(), ignoreReport: true})
        }
        return
    }

    if (document.querySelector('#center > .content > img[src*="not_found"]')) {
        const request = {}
        request.message = document.querySelector('#center > .content').innerText.trim()
        if (request.message.includes('Submission not available')) {
            request.ignoreReport = true
        }
        chrome.runtime.sendMessage(request)
        return
    }

    // div[role="dialog"] is also used by the Google consent banner (.fc-dialog), which does not block voting
    if (isVisibleElement(document.querySelector(TOS_DIALOG_SELECTOR))) {
        chrome.runtime.sendMessage({requiredConfirmTOS: true})
        await new Promise(resolve => {
            const timer2 = setInterval(() => {
                if (!document.querySelector(TOS_DIALOG_SELECTOR)) {
                    clearInterval(timer2)
                    resolve()
                }
            }, 1000)
        })
    }

    if (document.querySelector('#error_page div.notice_box')) {
        const request = {}
        request.message = document.querySelector('#error_page div.notice_box').innerText
        request.ignoreReport = true
        chrome.runtime.sendMessage(request)
        return
    }

    const form = document.querySelector('#submit_vote_form')
    const submit = form?.querySelector('button[type="submit"], input[type="submit"]')
    if (submit == null) {
        chrome.runtime.sendMessage({errorVoteNoElement: 'Vote form not found'})
        return
    }

    // The rating replaced reCAPTCHA with an invisible Cloudflare Turnstile which solves itself,
    // so instead of waiting for a captchaPassed message we wait for the token it writes into the form
    const turnstileField = document.querySelector('#submit_vote_form input[name="cf-turnstile-response"]')
    const turnstileWidget = document.querySelector('#turnstile-widget') || document.querySelector('#submit_vote_form .cf-turnstile')
    if (turnstileField == null && turnstileWidget == null && first) {
        // Another kind of captcha is in use, we wait until it is solved
        return
    }

    const project = await getProject()
    // The nick field is no longer a direct child of the form
    const nick = form.querySelector('input[name="mcname"]')
    if (nick != null) {
        nick.value = project.nick
    } else {
        // Servers without vote rewards have no nick field
        console.warn('Nick field not found, this server probably gives no vote reward')
    }

    if ((turnstileField != null || turnstileWidget != null) && !(turnstileField?.value.length > 0)) {
        await waitTurnstileToken('#submit_vote_form')
    }

    // vote() can be called a second time when the captcha reports itself as solved
    if (submitted) return
    submitted = true
    submit.click()
}

// The page gives the next daily reset (midnight ET) as a unix timestamp
function nextVoteTime() {
    const reset = Number(document.querySelector('[data-vote-reset]')?.getAttribute('data-vote-reset'))
    if (!(reset * 1000 > Date.now())) return null
    return reset * 1000 + 60000
}