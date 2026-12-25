import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default [
  { ignores: ["dist/**", "web/outlooks.json"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random" },
        { object: "Date", property: "now" },
      ],
      "no-restricted-syntax": [
        "error",
        "NewExpression[callee.name='Date'][arguments.length=0]",
      ],
    },
  },
];
