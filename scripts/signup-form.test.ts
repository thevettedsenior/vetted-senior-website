import { test, expect } from "bun:test";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignupForm } from "../src/components/SignupForm";

test("each signup field has a persistent visible label, uniquely associated across forms", async () => {
  const props = {
    intent: "briefing",
    signupFor: "the briefing",
    buttonLabel: "Email me the briefing",
    successMessage: "Subscribed",
  };
  const html = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(SignupForm, props),
      createElement(SignupForm, { ...props, compact: true }),
    ),
  );
  const inputs: { id: string | null; name: string | null }[] = [];
  const labels: { id: string | null; text: string; hidden: boolean }[] = [];
  let active: (typeof labels)[number] | undefined;
  await new HTMLRewriter()
    .on('input[name="name"], input[name="email"]', {
      element(el) {
        inputs.push({
          id: el.getAttribute("id"),
          name: el.getAttribute("name"),
        });
      },
    })
    .on("label", {
      element(el) {
        const label = {
          id: el.getAttribute("for"),
          text: "",
          hidden:
            el.hasAttribute("hidden") ||
            /(?:^|\s)(?:sr-only|hidden)(?:\s|$)/.test(
              el.getAttribute("class") || "",
            ),
        };
        labels.push(label);
        active = label;
        el.onEndTag(() => {
          active = undefined;
        });
      },
      text(chunk) {
        if (active) active.text += chunk.text;
      },
    })
    .transform(new Response(html))
    .text();
  expect(inputs).toHaveLength(4);
  for (const input of inputs) {
    expect(
      input.id,
      `Missing persistent label association for ${input.name}`,
    ).toBeTruthy();
    const label = labels.find((l) => l.id === input.id);
    expect(label?.text.trim()).toMatch(
      input.name === "name" ? /name/i : /email/i,
    );
    expect(label?.hidden).toBe(false);
  }
  expect(new Set(inputs.map((i) => i.id)).size).toBe(inputs.length);
});
