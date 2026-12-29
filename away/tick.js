// Says the time every half second, and answers what it is sent: is a worker of this page still alive, and for how long did it stand still?
"use strict";
let last = Date.now(), still = 0;
const look = () => { const now = Date.now(); still = Math.max(still, now - last); last = now; };
setInterval(look, 500);
onmessage = () => { look(); postMessage(still); still = 0; };
