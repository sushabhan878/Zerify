const UPI_APPS = /^(upi|tez|gpay|phonepe|paytmmp|paytm|credpay|bhim|amazonpay|intent):/i;

/** What the payment page may do next: come back to the app, open a UPI app, load a web page, or nothing. */
export function nextStep(url: string, returnUrl: string): 'return' | 'upi' | 'load' | 'block' {
  if (url === returnUrl || (url.startsWith(returnUrl) && /^[?#&/]/.test(url.slice(returnUrl.length)))) return 'return';
  if (UPI_APPS.test(url)) return 'upi';
  return /^(https:|about:|data:|blob:)/i.test(url) ? 'load' : 'block';
}

const literal = (value: string) => JSON.stringify(value).replace(/</g, '\\u003c');

/** Hands over to Cashfree's hosted checkout. The app never sees card numbers, PINs or passwords. */
export const checkoutPage = (sessionId: string, mode: 'sandbox' | 'production') => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script></head><body><script>
var fail=function(){window.ReactNativeWebView.postMessage('error')};
try{Cashfree({mode:${literal(mode)}}).checkout({paymentSessionId:${literal(sessionId)},redirectTarget:'_self'}).then(function(r){if(r&&r.error)fail()},fail)}catch(e){fail()}
</script></body></html>`;
