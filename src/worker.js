import { train, prepare } from "./transformer.js";
self.onmessage = ({ data }) => {
  try {
    const model = train(prepare(data.text), data.steps, data.lr, (h) =>
      postMessage({ history: h }),
    );
    postMessage({ model });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
