import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatGraphQLError, formatServerError } from "@openimis/fe-core";
import { graphqlErrors, serverError } from "@openimis/fe-core/testing";
import { reducer } from "./reducer";

// The error formatting belongs to fe-core and is tested there; here only the way the
// reducer stores its result matters. Stubbing the two helpers also keeps the test off
// fe-core's internal paths, which a git-installed fe-core (CI) does not expose.
vi.mock("@openimis/fe-core", () => ({
  formatGraphQLError: vi.fn(),
  formatServerError: vi.fn(),
}));

const initial = () => reducer(undefined, { type: "@@INIT" });
const dispatch = (state, type, payload) => reducer(state, { type, payload });

const USER = { username: "admin", iUser: { roles: [{ id: "1", name: "IMIS Administrator" }] } };

describe("profile reducer", () => {
  beforeEach(() => {
    vi.mocked(formatGraphQLError).mockReset().mockReturnValue(null);
    vi.mocked(formatServerError).mockReset();
  });

  it("forgets the previous user while the profile is loading", () => {
    const state = dispatch({ ...initial(), user: USER, errorUser: { code: 500 } }, "PROFILE_ROLES_REQ");

    expect(state).toEqual({ fetchingUser: true, fetchedUser: false, user: null, errorUser: null });
  });

  it("stores the user the server returns", () => {
    const state = dispatch(dispatch(initial(), "PROFILE_ROLES_REQ"), "PROFILE_ROLES_RESP", { data: { user: USER } });

    expect(state).toEqual({ fetchingUser: false, fetchedUser: true, user: USER, errorUser: null });
  });

  it("reports GraphQL errors returned alongside the data", () => {
    const payload = { data: { user: null }, ...graphqlErrors("denied") };
    vi.mocked(formatGraphQLError).mockReturnValue({ detail: "denied" });

    const state = dispatch(initial(), "PROFILE_ROLES_RESP", payload);

    expect(formatGraphQLError).toHaveBeenCalledWith(payload);
    expect(state.errorUser).toEqual({ detail: "denied" });
  });

  it("stops loading and reports a transport failure", () => {
    const payload = serverError(500, "Internal Server Error", "boom");
    const formatted = { code: 500, message: "Internal Server Error", detail: "boom" };
    vi.mocked(formatServerError).mockReturnValue(formatted);

    const state = dispatch(dispatch(initial(), "PROFILE_ROLES_REQ"), "PROFILE_ROLES_ERR", payload);

    expect(formatServerError).toHaveBeenCalledWith(payload);
    expect(state.fetchingUser).toBe(false);
    expect(state.errorUser).toEqual(formatted);
  });
});
