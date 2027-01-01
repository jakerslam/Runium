# Runtime compatibility replay

Generated from the pinned [corpus](compatibility-corpus.json) using
`scripts/report-runtime-tournament.mjs`. Each project was imported through
the UI in an isolated Chromium context. External requests were blocked.
A visible preview alone does not establish project identity. The edited column
requires a unique source marker in the preview. Export omissions can include
intentionally excluded secret paths. A checked export is compared with the
original archive, with the edited file expected to differ.

The task column reports only defined application-specific tasks. Missing tasks,
unavailable network services, framework tooling and full lifecycle coverage
prevent a fully compatible classification. No weighted score is assigned where
criteria are unverified. These observations do not establish mobile support.

| Project | Edited preview | Task | Export comparison | Edited source after reload | Blocked origins | Classification |
| --- | --- | --- | --- | --- | ---: | --- |
| [ahmadassaf/code-notes](https://github.com/ahmadassaf/code-notes/tree/fd95ae2e02db60a8442aee6ad8233d53b130b055) | — | unverified | checked | — | 0 | unverified |
| [alan2207/bulletproof-react](https://github.com/alan2207/bulletproof-react/tree/9506629ed003a561c6627735480cce4994244bb4) | — | unverified | 3 omitted | — | 0 | unverified |
| [ant-design/ant-design-pro](https://github.com/ant-design/ant-design-pro/tree/2ebb93eee4d3a9d90d4a75c85a511050df93e7b7) | — | unverified | 1 omitted | — | 0 | unverified |
| [ChatGPTNextWeb/NextChat](https://github.com/ChatGPTNextWeb/NextChat/tree/5d91d55e008ead1ed775eb5c20afd7cd92028c5f) | — | unverified | checked | — | 0 | unverified |
| [davidgaroro/vuetify-todo-pwa](https://github.com/davidgaroro/vuetify-todo-pwa/tree/62ff431eb699b60dcf46d86b546d99db6424d0df) | — | unverified | checked | — | 0 | unverified |
| [devias-io/material-kit-react](https://github.com/devias-io/material-kit-react/tree/6423e1a2f092c50d7e1e22f3e43344df02af41de) | — | unverified | checked | — | 0 | unverified |
| [epicweb-dev/epic-stack](https://github.com/epicweb-dev/epic-stack/tree/25a29863f0093cf813a5374a8147bf526b1f9dfe) | — | unverified | 1 omitted | — | 0 | unverified |
| [excalidraw/excalidraw](https://github.com/excalidraw/excalidraw/tree/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e) | — | unverified | 3 omitted | — | 0 | unverified |
| [GoogleChromeLabs/proxx](https://github.com/GoogleChromeLabs/proxx/tree/c6c155898886a7eb01f960816a16a93a4a5c2c63) | — | unverified | checked | — | 0 | unverified |
| [gothinkster/react-redux-realworld-example-app](https://github.com/gothinkster/react-redux-realworld-example-app/tree/ee72eba4056392c95a27bc48d385d3f54ba38a18) | — | unverified | checked | — | 0 | unverified |
| [gothinkster/vue-realworld-example-app](https://github.com/gothinkster/vue-realworld-example-app/tree/d461064469586211b0d9c87457e47093e8e6116e) | — | unverified | checked | — | 0 | unverified |
| [jakearchibald/svgomg](https://github.com/jakearchibald/svgomg/tree/f925656d40a507c512bf95ee14ad16445a4ad3ed) | — | unverified | checked | — | 0 | unverified |
| [josdejong/jsoneditor](https://github.com/josdejong/jsoneditor/tree/85dfeee8129f2a47ca67d8475327f9e3716797d5) | — | unverified | 2 omitted | — | 0 | unverified |
| [mdn/beginner-html-site-scripted](https://github.com/mdn/beginner-html-site-scripted/tree/1a416e1be4e08baecc24abf8b9a8efcb4bb8737a) | yes | unverified | checked | yes | 1 | partial |
| [nuxt/examples](https://github.com/nuxt/examples/tree/08182d17f8205ad77992783c0eb9c78d7d7863a8) | — | unverified | 1 omitted | — | 0 | unverified |
| [shadcnstore/shadcn-dashboard-landing-template](https://github.com/shadcnstore/shadcn-dashboard-landing-template/tree/89c1565641cf0ee75d3ce57592dc863b7bfb541f) | — | unverified | checked | — | 1 | unverified |
| [soybeanjs/soybean-admin](https://github.com/soybeanjs/soybean-admin/tree/a5a8d4ff6dc6a2133d014ce55393c34711ed961d) | — | unverified | 4 omitted | — | 0 | unverified |
| [sveltejs/realworld](https://github.com/sveltejs/realworld/tree/df796708040f5200ec572b28ab7f88ecee5794dd) | — | unverified | 1 omitted | — | 0 | unverified |
| [taniarascia/mvc](https://github.com/taniarascia/mvc/tree/b4d5992a03efeaaac0d49bfe71d63ed3e0b85555) | yes | observed | checked | yes | 0 | partial |
| [vbenjs/vue-vben-admin](https://github.com/vbenjs/vue-vben-admin/tree/eb059dbf0380df97d21d1975994949d91417fb70) | — | unverified | 26 omitted | — | 0 | unverified |
| [verlok/vanilla-lazyload](https://github.com/verlok/vanilla-lazyload/tree/ea70d4b698fa0060b27d11fa41b514879243954c) | — | unverified | checked | — | 1 | unverified |
| [vladocar/Minimal-Notes](https://github.com/vladocar/Minimal-Notes/tree/db5d27c1b98b5ac04daaf22857f2c7a32dabf80b) | yes | failed | checked | yes | 2 | partial |
| [vuejs/vue-hackernews-2.0](https://github.com/vuejs/vue-hackernews-2.0/tree/98399b55c6f1da4197840ba76189795b3e95be0f) | — | unverified | checked | — | 0 | unverified |
| [X1-Il/ToDo-app](https://github.com/X1-Il/ToDo-app/tree/893c0566152f645e7be44b9f5ad494014228e779) | — | unverified | checked | — | 0 | unverified |

Total attempts: 24. Verified edited previews: 3.
