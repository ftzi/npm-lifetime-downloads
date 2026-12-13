// npm's naming rules, matched without case so packages named before npm required lowercase still resolve.
// https://github.com/npm/validate-npm-package-name
const packageNamePattern =
  /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/iu;
const maxPackageNameLength = 214;

export const isValidPackageName = (name: string): boolean =>
  name.length <= maxPackageNameLength && packageNamePattern.test(name);
