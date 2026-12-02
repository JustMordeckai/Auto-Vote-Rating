{
    const port = document.getElementById('avr-alert-port')

    if (port) {
        port.remove()

        alert = new Proxy(alert, {
            apply(target, thisArg, args) {
                port.dispatchEvent(new CustomEvent('state', {detail: {alert: true, url: document.location.href, message: args[0]}}))
            }
        })

        confirm = new Proxy(confirm, {
            apply(target, thisArg, args) {
                port.dispatchEvent(new CustomEvent('state', {detail: {confirm: true, url: document.location.href, message: args[0]}}))
                return true
            }
        })
    }
}

// Firefox rejects executeScript when the value of the last statement cannot be cloned (a DOM node, a Proxy),
// so the script ends on a plain value, like api.js
// noinspection BadExpressionStatementJS
true
