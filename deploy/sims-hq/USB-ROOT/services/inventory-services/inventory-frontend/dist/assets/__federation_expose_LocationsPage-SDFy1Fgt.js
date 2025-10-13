import { importShared } from './__federation_fn_import-DU8eJP19.js';

const {jsx,jsxs} = await importShared('react/jsx-runtime');

await importShared('react');

function Locations() {
  return /* @__PURE__ */ jsxs("div", { style: { padding: 20 }, children: [
    /* @__PURE__ */ jsx("h1", { children: "Inventory → Locations" }),
    /* @__PURE__ */ jsx("p", { children: "This is a test page for Locations in Inventory Frontend." })
  ] });
}

export { Locations as default };
