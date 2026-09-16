import van from "vanjs-core";
import VanJSIcon from "../tests/fixtures/vanjs.svg?van";
import "./app.css";

export const App = () => {
  const { div, h1, label, input } = van.tags;
  const width = van.state(128);

  return div(
    h1(
      "Hello VanJS!",
    ),
    div(
      {
        class: "card",
        style: "display: flex; flex-direction: column; justify-content: center",
      },
      label(
        { for: "width" },
        "Width",
        input({
          placeholder: "Set width",
          name: "width",
          id: "width",
          value: width,
          type: "number",
          style: "margin: 0 1rem",
          onChange: (e) => width.val = Number(e.target.value),
        }),
      ),
      VanJSIcon({
        class: "logo vanjs",
        version: "1.5",
        width: width,
        height: "100%",
        fill: "currentColor",
      }),
      // VanJSIcon(),
    ),
  );
};

const root = document.getElementById("app") as Element;

van.add(root, App());
