if (document.readyState === 'loading') {
    window.portAlert = document.createElement('div')
    window.portAlert.id = 'avr-alert-port'
    document.documentElement.appendChild(window.portAlert)
}

// Firefox rejects executeScript when the value of the last statement cannot be cloned (a DOM node, a Proxy),
// so the script ends on a plain value, like api.js
// noinspection BadExpressionStatementJS
true
