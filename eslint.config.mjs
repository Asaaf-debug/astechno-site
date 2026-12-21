export default [
  { ignores: ["dist/**", ".qa/**", ".wrangler/**"] },
  {
    files: ["**/*.mjs", "script.js", "functions/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      globals: { console: "readonly", process: "readonly", URL: "readonly" },
    },
    rules: {
      "no-unused-vars": "error",
      "no-undef": "error",
      "no-unreachable": "error",
      "no-constant-condition": "error",
      "no-dupe-keys": "error",
      eqeqeq: ["error", "always"],
    },
  },
  {
    files: ["script.js"],
    languageOptions: {
      globals: {
        document: "readonly",
        window: "readonly",
        fetch: "readonly",
        FormData: "readonly",
        URLSearchParams: "readonly",
      },
    },
  },
  {
    files: ["functions/**/*.js", "tests/**/*.mjs"],
    languageOptions: {
      globals: {
        Request: "readonly",
        Response: "readonly",
        URLSearchParams: "readonly",
      },
    },
  },
];
