import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/public/**",
      "**/*.d.ts",
    ],
  },
  ...tseslint.configs.recommended,
  { rules: { "@typescript-eslint/consistent-type-imports": "error" } },
];
