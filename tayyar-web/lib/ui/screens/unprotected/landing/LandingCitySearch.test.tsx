import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LandingCitySearch from "./LandingCitySearch";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  save: vi.fn(),
  setUserAddress: vi.fn(),
  getCurrentLocation: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) =>
    ({
      searchCity: "Search for a city...",
      current_location_btn: "Current Location",
      show_items_btn: "Show Items",
      Address: "Address",
    })[key] ?? key,
}));

vi.mock("@/lib/context/global/google-maps.context", async () => {
  const React = await import("react");
  return { GoogleMapsContext: React.createContext({ isLoaded: true }) };
});

vi.mock("@/lib/context/address/address.context", () => ({
  useUserAddress: () => ({ setUserAddress: mocks.setUserAddress }),
}));

vi.mock("@/lib/hooks/useDebounce", () => ({ default: (value: string) => value }));
vi.mock("@/lib/hooks/useLocation", () => ({
  default: () => ({ getCurrentLocation: mocks.getCurrentLocation }),
}));
vi.mock("@/lib/utils/methods/local-storage", () => ({
  onUseLocalStorage: mocks.save,
}));

const prediction = {
  description: "Mansoura, Egypt",
  place_id: "mansoura",
};

describe("LandingCitySearch", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    window.google = {
      maps: {
        places: {
          PlacesServiceStatus: { OK: "OK" },
          AutocompleteService: class {
            getPlacePredictions(
              _request: unknown,
              callback: (results: Array<typeof prediction>, status: string) => void,
            ) {
              callback([prediction], "OK");
            }
          },
        },
        Geocoder: class {
          geocode(
            _request: unknown,
            callback: (
              results: Array<{
                geometry: { location: { lat: () => number; lng: () => number } };
              }>,
              status: string,
            ) => void,
          ) {
            callback(
              [
                {
                  geometry: {
                    location: { lat: () => 31.0409, lng: () => 31.3785 },
                  },
                },
              ],
              "OK",
            );
          }
        },
      },
    } as unknown as typeof window.google;
  });

  it("supports keyboard selection, clearing, persistence, and discovery routing", async () => {
    render(<LandingCitySearch />);
    const input = screen.getByRole("combobox", { name: "Search for a city..." });
    const submit = screen.getByRole("button", { name: /Show Items/ });

    expect(submit).toBeDisabled();
    fireEvent.change(input, { target: { value: "Ma" } });
    const option = await screen.findByRole("option", { name: "Mansoura, Egypt" });
    expect(option).toBeVisible();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "landing-city-option-0");
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(submit).toBeEnabled());

    fireEvent.change(input, { target: { value: "Mansoura" } });
    expect(submit).toBeDisabled();
    fireEvent.change(input, { target: { value: "Ma" } });
    await screen.findByRole("option", { name: "Mansoura, Egypt" });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    expect(mocks.save).toHaveBeenCalledWith(
      "save",
      expect.any(String),
      expect.stringContaining("Mansoura, Egypt"),
    );
    expect(mocks.setUserAddress).toHaveBeenCalled();
    expect(mocks.push).toHaveBeenCalledWith("/discovery");
  });

  it("persists current location and routes directly to discovery", async () => {
    mocks.getCurrentLocation.mockImplementation(
      (
        callback: (
          err: unknown,
          location: {
            deliveryAddress: string;
            latitude: number;
            longitude: number;
          },
        ) => void,
      ) =>
        callback(null, {
          deliveryAddress: "Cairo, Egypt",
          latitude: 30.0444,
          longitude: 31.2357,
        }),
    );
    render(<LandingCitySearch />);
    fireEvent.click(screen.getByRole("button", { name: "Current Location" }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/discovery"));
    expect(mocks.save).toHaveBeenCalledWith(
      "save",
      expect.any(String),
      expect.stringContaining("Cairo, Egypt"),
    );
  });
});