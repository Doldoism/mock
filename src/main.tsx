import { render } from "preact";
import "@fontsource-variable/noto-sans-sc";
import { App } from "./app";
import "./styles.css";
import "./app-extra.css";

render(<App />, document.getElementById("app")!);
