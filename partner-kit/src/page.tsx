import { render } from "preact";
import { PartnerPage } from "./form.tsx";
import { isHandle, newHandle } from "./handle.ts";

/** The company's ordinary website. It works with no agent, and can pick up a request from a link. */
const fromLink = new URLSearchParams(location.hash.slice(1)).get("request");
const root = document.querySelector("#page");
if (root) render(<PartnerPage handle={isHandle(fromLink) ? fromLink : newHandle()} />, root);
