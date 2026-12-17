import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Los componentes de un test no deben quedar montados para el siguiente.
afterEach(() => cleanup());
