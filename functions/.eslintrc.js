module.exports = {
  env: {
    browser: false,
    node: true,
    es2021: true,
  },
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "script", // ← مهم جدًا لـ CommonJS
  },
  extends: ["eslint:recommended", "google"],
  rules: {
    "no-restricted-globals": ["error", "name", "length"],
    "prefer-arrow-callback": "error",
    quotes: ["error", "double", { allowTemplateLiterals: true }],
    "max-len": ["error", { code: 200 }],
    indent: ["error", 2],
    "object-curly-spacing": "off",
    "no-unused-vars": [
      "warn",
      { varsIgnorePattern: "context|onRequest|logger" }, // تجاهل vars غير مستخدمة
    ],
  },
  overrides: [
    {
      files: ["**/*.spec.*"],
      env: { mocha: true },
      rules: {},
    },
  ],
};
