# PR 30967 verification

This branch manually verifies the fallback proposed in
[ionic-team/ionic-framework#30967](https://github.com/ionic-team/ionic-framework/pull/30967)
against the reproduction for
[ionic-team/ionic-framework#29751](https://github.com/ionic-team/ionic-framework/issues/29751).

This is diagnostic evidence, not a completed fix or an automated regression
test.

## Setup under test

- Angular 20.3.16 with client hydration enabled
- `@ionic/angular` 8.8.13
- `@ionic/angular-server` 8.8.13
- The Stencil 4.43.5 hydrate runtime bundled by Ionic 8.8.13
- Node/Express SSR using Domino

The PR implementation is copied into
[`src/app/ionic-server-pr-30967.module.ts`](./src/app/ionic-server-pr-30967.module.ts)
and used in place of the published `IonicServerModule`. When the server-side
document does not provide `attachShadow`, it passes these options to Stencil:

```ts
{
  serializeShadowRoot: 'scoped',
  clientHydrateAnnotations: true,
}
```

## Reproduction procedure

Install the locked dependencies:

```bash
npm ci
```

Build the browser and server bundles:

```bash
npm run build:ssr
```

Start the Express SSR server:

```bash
npm run serve:ssr
```

Open <http://localhost:4000> in Chrome.

## Server-side result

The server returns HTTP 200 and does not report the original
`attachShadow is not a function` error. The returned HTML contains the
server-rendered Ionic button, scoped styles, and Stencil client-hydration
annotations. For example:

```html
<ion-app ngh="0" class="md ion-page hydrated" s-id="7">
  <!--r.7-->
  <ion-button ngh="0" hidden s-id="8">
    <!--r.8-->
    <button class="button-native" c-id="8.0.0.0">...</button>
  </ion-button>
</ion-app>
```

This confirms that the proposed fallback avoids the server-side failure and
produces rendered SSR output.

## Browser result

During Angular client hydration, Chrome reports:

```text
ERROR TypeError: e.hasAttribute is not a function
```

The minified function in this build maps to Angular's skip-hydration check:

```js
function NE(e) {
  return e.hasAttribute('ngSkipHydration');
}
```

Run this probe in the Chrome DevTools console after the page loads:

```js
(async () => {
  const button = document.querySelector('ion-button');
  const app = document.querySelector('ion-app');

  await customElements.whenDefined('ion-button');
  await button.componentOnReady?.();

  return {
    hidden: button.hidden,
    hasShadowRoot: !!button.shadowRoot,
    lightNativeButtons:
      button.querySelectorAll(':scope > button.button-native').length,
    shadowNativeButtons:
      button.shadowRoot?.querySelectorAll('button.button-native').length ?? 0,
    ionAppChildren: app.children.length,
  };
})();
```

Observed result:

```json
{
  "hidden": true,
  "hasShadowRoot": true,
  "lightNativeButtons": 0,
  "shadowNativeButtons": 1,
  "ionAppChildren": 1
}
```

## Interpretation

`ionAppChildren: 1` indicates that the Stencil 4.40+ fix for child enumeration
is present. The shadow root and native button also show that Stencil performs
part of its client-side initialization.

However, the Ionic host remains hidden and Angular hydration throws. The
Stencil `<!--r.7-->` annotation is inserted before the Angular-owned
`<ion-button>`. Angular expects the element at that position, receives the
comment node instead, and calls `hasAttribute` on it.

Therefore, updating the bundled Stencil runtime to 4.40 or later is not enough
to resolve issue #29751. PR #30967 avoids the server-side `attachShadow`
failure, but its annotated scoped output still conflicts with Angular client
hydration. A complete regression test should load the SSR response in a
browser, fail on console or page errors, and verify that the Ionic host is no
longer hidden after hydration.
