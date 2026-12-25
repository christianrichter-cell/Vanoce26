"use strict";
// Na vlastním počítači se hraje proti místnímu serveru.
const CONFIG = {
  ENDPOINT: /^(localhost|127\.|10\.|192\.168\.|172\.)/.test(location.hostname) ? "/exec" : "https://script.google.com/macros/s/AKfycbyAx-4-eGVwGR8ef83QpmR8YD2_c7YlEVlUIRy73CEv3o-A4AiKrdp136aiRcZ0JPcLVw/exec",
};
