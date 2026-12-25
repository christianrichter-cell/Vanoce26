"use strict";
// Na vlastním počítači se hraje proti místnímu serveru.
const CONFIG = {
  ENDPOINT: /^(localhost|127\.|10\.|192\.168\.|172\.)/.test(location.hostname) ? "/exec" : "",
};
