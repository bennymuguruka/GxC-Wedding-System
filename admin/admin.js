import { Amplify } from "aws-amplify";
import { fetchAuthSession, getCurrentUser, signIn, signOut } from "aws-amplify/auth";
import outputs from "../amplify_outputs.json";
import { generateClient } from "aws-amplify/data";

Amplify.configure(outputs);
const client = generateClient({ authMode: "userPool" });

const authStatus = document.querySelector("#authStatus");
const signInSection = document.querySelector("#signInSection");
const accessDeniedSection = document.querySelector("#accessDeniedSection");
const dashboardSection = document.querySelector("#dashboardSection");

const signInForm = document.querySelector("#signInForm");
const signInError = document.querySelector("#signInError");
const emailInput = document.querySelector("#adminEmail");
const passwordInput = document.querySelector("#adminPassword");

const signOutButton = document.querySelector("#signOutButton");
const deniedSignOutButton = document.querySelector("#deniedSignOutButton");
const reportContent = document.querySelector("#reportContent");
const dashboardStatus = document.querySelector("#dashboardStatus");

let reportRequest = 0;

const sections = [
    signInSection,
    accessDeniedSection,
    dashboardSection
];

function showSection(section) {
    authStatus.hidden = true;

    sections.forEach(Section => {
        Section.hidden = Section !== section;
    });
}

function showSignIn() {
    signInError.textContent = "";
    showSection(signInSection);
    emailInput.focus();
}

async function hasAdminAccess() {
    const session = await fetchAuthSession({
        forceRefresh: true
    });

    const groups = session.tokens?.accessToken?.payload?.["cognito:groups"] ?? [];
    return Array.isArray(groups) && groups.includes("ADMINS");
}

async function openProtectedArea() {
    if (await hasAdminAccess()) {
        showSection(dashboardSection);
        await loadReport();
    }
    else {
        showSection(accessDeniedSection);
    }
}

async function handleSignInResult(result) {
    if (result.isSignedIn || result.nextStep?.signInStep === "DONE") {
        passwordInput.value = "";
        await openProtectedArea();
        return;
    }

    signInError.textContent = "Your account requires additional verification before signing in."

    showSection(signInSection);
}

signInForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = signInForm.querySelector("button");

    if (button.disabled) {
        return;
    }

    signInError.textContent = "";
    button.disabled = true;
    button.textContent = "Signing in...";

    try {
        const result = await signIn({
            username: emailInput.value.trim(),
            password: passwordInput.value
        });

        await handleSignInResult(result);
    }
    catch (error) {
        if (error?.name === "NotAuthorizedException" || error?.name === "UserNotFoundException") {
            signInError.textContent = "The email address or password is incorrect.";
        }
        else if (error?.name === "LimitExceededException" || error?.name === "TooManyRequestsException") {
            signInError.textContent = "Too many attempts. Please wait and try again.";
        }
        else {
            signInError.textContent = "We could not complete sign-in. Please try again.";
        }
    }
    finally {
        button.disabled = false;
        button.textContent = "Sign in";
    }
});

async function handleSignOut() {
    reportRequest += 1;
    signOutButton.disabled = true;
    deniedSignOutButton.disabled = true;

    document.querySelector("#reportContent").replaceChildren();
    document.querySelector("#dashboardStatus").textContent = "";

    try {
        await signOut();
        signInForm.reset();
        showSignIn();
    } catch {
        authStatus.hidden = false;
        authStatus.textContent = "We could not sign you out. Please try again."
    }
    finally {
        signOutButton.disabled = false;
        deniedSignOutButton.disabled = false;
    }
}

signOutButton.addEventListener("click", handleSignOut);
deniedSignOutButton.addEventListener("click", handleSignOut);

function renderTotals(invitations) {
    const attending = invitations.filter((invitation) => invitation.rsvpStatus === "ATTENDING");
    const declined = invitations.filter((invitation) => invitation.rsvpStatus === "DECLINED");
    const allocatedSeats = invitations.reduce((total, invitation) => total + (Number(invitation.maximumPartySize) || 0), 0);
    const confirmedAttendance = attending.reduce((total, invitation) => total + (Number(invitation.confirmedPartySize) || 0), 0);

    const responses = attending.length + declined.length;

    const responseRate = invitations.length ? Math.round((responses / invitations.length) * 1000) / 10 : 0;

    const totals = [
        ["Total invitations", invitations.length],
        ["Total allocated seats", allocatedSeats],
        ["Confirmed attendance", confirmedAttendance],
        ["Declined invitations", declined.length],
        ["Outstanding responses", invitations.length - responses],
        ["RSVP response rate", `${responseRate}%`]
    ];

    const summary = document.createElement("dl");
    summary.className = "report-totals";

    totals.forEach(([label, value]) => {
        const item = document.createElement("div");
        const title = document.createElement("dt");
        title.textContent = label;

        const amount = document.createElement("dd");
        amount.textContent = String(value);

        item.append(title, amount);
        summary.append(item);
    });

    reportContent.append(summary);
}

function formatReportDate(value) {
    if (!value) {
        return "Not recorded";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Invalid date";
    }

    return new Intl.DateTimeFormat("en-ZA", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Johannesburg"
    }).format(date);
}

function renderInvitationTable(invitations) {
    const wrapper = document.createElement("div");
    wrapper.className = "report-table-wrapper";
    wrapper.tabIndex = 0;
    wrapper.setAttribute("role", "region");
    wrapper.setAttribute("aria-label", "Initation list");


    const table = document.createElement("table");
    table.className = "report-table";

    const caption = document.createElement("caption");
    caption.textContent = "Invitations";

    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");

    const headings = [
        "Main invitee",
        "Phone number",
        "Allocated seats",
        "RSVP status",
        "Confirmed party size",
        "Additional guests",
        "Invitation sent",
        "Reminder sent",
        "WhatsApp delivery",
        "Actions"
    ];

    headings.forEach((heading) => {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = heading;
        headerRow.append(cell);
    });

    head.append(headerRow);

    const body = document.createElement("tbody");

    const sortedInvitations = [...invitations].sort((a, b) =>
        (a.primaryGuestName ?? "").localeCompare(
            b.primaryGuestName ?? ""
        )
    );

    sortedInvitations.forEach((invitation) => {
        const row = document.createElement("tr");
        const status = invitation.rsvpStatus ?? "PENDING";
        const attending = status === "ATTENDING";

        const statusLabels = {
            PENDING: "Outstanding",
            ATTENDING: "Attending",
            DECLINED: "Declined"
        };

        const additionalNames = attending ? (invitation.guestNames ?? []).filter((name) => typeof name === "string" && name.trim()).join(",") : "";
        const deliveryStatus = invitation.whatsappDeliveryStatus
            ? invitation.whatsappDeliveryStatus.toLowerCase().replaceAll("_", " ")
            : "Not recorded";

        const values = [
            invitation.primaryGuestName ?? "Unnamed invitation",
            invitation.phoneNumber ?? "-",
            invitation.maximumPartySize ?? "-",
            statusLabels[status] ?? "Unknown",
            attending ? invitation.confirmedPartySize ?? "Not recorded" : status === "DECLINED" ? 0 : "-",
            additionalNames || "-",
            formatReportDate(invitation.invitationSentAt),
            formatReportDate(invitation.reminderSentAt),
            deliveryStatus
        ];

        values.forEach((value) => {
            const cell = document.createElement("td");
            cell.textContent = String(value);
            row.append(cell);
        });

        const actionCell = document.createElement("td");
        const sendButton = document.createElement("button");
        const sendStatus = document.createElement("span");

        sendButton.type = "button";
        sendButton.textContent = "Send invitation";
        sendButton.disabled = !invitation.id || !invitation.phoneNumber;
        sendStatus.setAttribute("role", "status");

        sendButton.addEventListener("click", async () => {
            sendButton.disabled = true;
            sendButton.textContent = "Sending...";
            sendStatus.textContent = "";

            try {
                const { data, errors } = await client.mutations.sendInvitation(
                    { code: invitation.id },
                    { authMode: "userPool" }
                );

                if (errors?.length || !data) {
                    throw new Error(
                        errors?.[0]?.message || "No message ID was returned"
                    );
                }

                sendStatus.textContent = " Accepted by WhatsApp.";
                sendButton.textContent = "Send again";
            } catch (error) {
                sendStatus.textContent =
                    ` ${error.message || "Could not send invitation."}`;
                sendButton.textContent = "Try again";
            } finally {
                sendButton.disabled = false;
            }
        });

        actionCell.append(sendButton, sendStatus);
        row.append(actionCell);

        body.append(row);
    });

    table.append(caption, head, body);
    wrapper.append(table);
    reportContent.append(wrapper);
}

async function loadReport() {
    const request = ++reportRequest;

    reportContent.replaceChildren();
    dashboardStatus.textContent = "Loading invitations...";

    try {
        const invitations = [];
        let nextToken;

        do {
            const result = await client.models.Invitation.list({
                authMode: "userPool",
                limit: 100,
                nextToken
            });

            if (request !== reportRequest) {
                return;
            }

            if (result.errors?.length) {
                throw new Error("Invitation report could not be loaded");
            }

            invitations.push(...(result.data ?? []));
            nextToken = result.nextToken ?? undefined;
        }
        while (nextToken);

        renderTotals(invitations);
        renderInvitationTable(invitations);

        dashboardStatus.textContent = invitations.length ? "" : "No invitations have been added yet.";
    }
    catch {
        if (request !== reportRequest) {
            return;
        }

        reportContent.replaceChildren();
        dashboardStatus.textContent = "We could not load the report. Please refresh and try again.";
    }
}


async function initializeAdmin() {
    try {
        await getCurrentUser();
        await openProtectedArea();
    }
    catch {
        showSignIn();
    }
}

initializeAdmin();
