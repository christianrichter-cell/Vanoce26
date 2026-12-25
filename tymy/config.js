"use strict";
// Na vlastním počítači se hraje proti místnímu serveru.
const CONFIG = {
  ENDPOINT: /^(localhost|127\.|10\.|192\.168\.|172\.)/.test(location.hostname) ? "/exec" : "https://script.google.com/macros/s/AKfycbwXwbCQpquKyVcYDl_0J0Zg7ItiSXBHbn4_4gHe8y8Re0q1axM0flT5cuJVrJ5MOrZh/exec",
};
