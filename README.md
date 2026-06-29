# @seepine/vue-tsc

[![codecov][codecov-img]][codecov-href]
[![npm version][npm-version-img]][npm-version-href]
[![npm downloads][npm-downloads-img]][npm-downloads-href]
[![License][license-img]][license-href]

> 它和上游 [`vuejs/vue-tsc`](https://github.com/vuejs/language-tools/tree/master/packages/vue-tsc) 完全一致
>
> 仅仅只是为了解决与 [Bun](https://bun.com/) 的 [兼容问题 #4082](https://github.com/vuejs/language-tools/issues/4082)。

## 快速开始

### 移除 vue-tsc

```sh
pnpm remove vue-tsc
```

### 安装 @seepine/vue-tsc

```sh
pnpm add -D @seepine/vue-tsc
```

### 脚本

```json
{
  "scripts": {
    "type-check": "vue-tsc -b --noEmit"
  }
}
```

## License

MIT © [seepine](https://github.com/seepine)

[codecov-img]: https://codecov.io/gh/seepine/vue-tsc/graph/badge.svg
[codecov-href]: https://codecov.io/gh/seepine/vue-tsc
[npm-version-img]: https://img.shields.io/npm/v/@seepine/vue-tsc
[npm-version-href]: https://www.npmjs.com/package/@seepine/vue-tsc
[npm-downloads-img]: https://img.shields.io/npm/dm/@seepine/vue-tsc
[npm-downloads-href]: https://npmjs.com/package/@seepine/vue-tsc
[license-img]: https://img.shields.io/github/license/seepine/vue-tsc.svg
[license-href]: https://github.com/seepine/vue-tsc/blob/main/LICENSE
