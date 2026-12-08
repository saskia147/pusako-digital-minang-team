
(function (window) {
    "use strict";

    // Base URL API
    const BASE_URL = (
        window.PUSAKO_API_BASE_URL || "https://crafty-willow-handyman.ngrok-free.dev"
    ).replace(/\/+$/, "");

    // Custom API Error
    class ApiError extends Error {
        constructor(message, status, data) {
            super(message);
            this.name = "ApiError";
            this.status = status;
            this.data = data;
        }
    }

    // Fungsi utama request API
    async function request(path, options = {}) {
        const {
            method = "GET",
            body,
            headers: customHeaders = {},
            auth = false,
            token,
            signal
        } = options;

        const headers = new Headers(customHeaders);

        headers.set("Accept", "application/json");

        let requestBody;

        if (body !== undefined) {
            if (body instanceof FormData) {
                requestBody = body;
            } else if (typeof body === "string") {
                requestBody = body;
            } else {
                requestBody = JSON.stringify(body);
                headers.set(
                    "Content-Type",
                    "application/json"
                );
            }
        }

        // Authorization token
        const accessToken = token || (
            auth
                ? window.localStorage.getItem("pusako_token")
                : null
        );

        if (accessToken) {
            headers.set(
                "Authorization",
                `Bearer ${accessToken}`
            );
        }

        const endpoint = path.startsWith("/")
            ? path
            : `/${path}`;

        let response;

        try {
            response = await fetch(
                `${BASE_URL}${endpoint}`,
                {
                    method,
                    headers,
                    body: requestBody,
                    signal,
                    credentials: "same-origin"
                }
            );
        } catch (error) {
            throw new ApiError(
                error.name === "AbortError"
                    ? "Permintaan dibatalkan."
                    : "Server API tidak dapat dihubungi.",
                0,
                error
            );
        }

        const raw = await response.text();
        let data = null;

        if (raw) {
            try {
                data = JSON.parse(raw);
            } catch {
                data = { message: raw };
            }
        }

        if (!response.ok) {
            const message =
                data?.message ||
                data?.error ||
                `Permintaan gagal (HTTP ${response.status}).`;

            throw new ApiError(
                message,
                response.status,
                data
            );
        }

        return data;
    }

    // API Methods
    const PusakoAPI = {
        getBaseUrl() {
            return BASE_URL;
        },

        request,

        get(path, options = {}) {
            return request(path, {
                ...options,
                method: "GET"
            });
        },

        post(path, body, options = {}) {
            return request(path, {
                ...options,
                method: "POST",
                body
            });
        },

        put(path, body, options = {}) {
            return request(path, {
                ...options,
                method: "PUT",
                body
            });
        },

        delete(path, options = {}) {
            return request(path, {
                ...options,
                method: "DELETE"
            });
        },

        ApiError
    };

    // Expose API Client
    window.PusakoAPI = Object.freeze(PusakoAPI);

})(window);
