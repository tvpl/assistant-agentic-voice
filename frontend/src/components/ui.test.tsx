// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Badge, Button, Card } from "./ui";

afterEach(cleanup);

describe("Button", () => {
  it("expõe um nome acessível", () => {
    const { getByRole } = render(<Button>Salvar</Button>);
    expect(getByRole("button", { name: "Salvar" }).textContent).toContain("Salvar");
  });

  it("fica desabilitado quando loading", () => {
    const { getByRole } = render(<Button loading>Salvar</Button>);
    expect((getByRole("button") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Card e Badge", () => {
  it("Card renderiza título e conteúdo", () => {
    const { getByText } = render(<Card title="Resumo">conteúdo</Card>);
    expect(getByText("Resumo")).toBeTruthy();
    expect(getByText("conteúdo")).toBeTruthy();
  });

  it("Badge renderiza o texto", () => {
    const { getByText } = render(<Badge tone="red">alta</Badge>);
    expect(getByText("alta")).toBeTruthy();
  });
});
