import { Platform } from "react-native";
import { fromByteArray } from "base64-js";
import { getItem } from "@/lib/storage";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://statworkforce.com";
const TOKEN_KEY = "swf_employee_token_v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getItem(TOKEN_KEY);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(body?.error ?? "Something went wrong", response.status);
  }

  return body as T;
}

export type LoginResponse = {
  token: string;
  user: { id: string; firstName: string; lastName: string; accountType: string };
};

export function login(badgeNumber: string, password: string) {
  return request<LoginResponse>("/api/employee/token", {
    method: "POST",
    body: JSON.stringify({ email:badgeNumber, password }),
  });
}

export type MeResponse = {
  id: string;
  firstName: string;
  lastName: string;
  accountType: string;
  badgeNumber: string;
  jobType: { id: string; name: string } | null;
  title: string | null;
  shiftPattern: string | null;
  hospitalName: string;
  units: { id: string; name: string; type: string }[];
};

export function getMe() {
  return request<MeResponse>("/api/me");
}

export type ScheduleAssignment = {
  id: string;
  shiftId: string;
  status: string;
  shift: {
    startTime: string;
    endTime: string;
    unit: { name: string };
    jobType: { name: string };
    // null covers standalone shifts (no schedule period at all) — treated as
    // always syncable, only DRAFT periods hold sync back.
    schedulePeriod: { status: "DRAFT" | "PUBLISHED" } | null;
  };
};

export function getSchedule() {
  return request<{ assignments: ScheduleAssignment[] }>("/api/schedule");
}

export type CredentialType =
  | "RN_LICENSE"
  | "LPN_LICENSE"
  | "ACLS"
  | "BLS"
  | "PALS"
  | "NIHSS"
  | "CCRN"
  | "CMC"
  | "ADVANCED_DEGREE"
  | "OTHER";

// Mirrors src/lib/credential-types.ts's CREDENTIAL_TYPE_LABELS — kept in
// sync by hand since the mobile app can't import server-only Prisma types.
export const CREDENTIAL_TYPE_OPTIONS: { value: CredentialType; label: string }[] = [
  { value: "RN_LICENSE", label: "RN License (Nursing)" },
  { value: "LPN_LICENSE", label: "LPN License (Nursing)" },
  { value: "ACLS", label: "ACLS" },
  { value: "BLS", label: "BLS" },
  { value: "PALS", label: "PALS" },
  { value: "NIHSS", label: "NIHSS" },
  { value: "CCRN", label: "CCRN" },
  { value: "CMC", label: "CMC" },
  { value: "ADVANCED_DEGREE", label: "Advanced Degree" },
  { value: "OTHER", label: "Custom / Other" },
];

export type Credential = {
  id: string;
  type: string;
  customName: string | null;
  issuingBody: string | null;
  expirationDate: string;
  fileName: string | null;
  fileUploadedAt: string | null;
};

export function getCredentials() {
  return request<{ credentials: Credential[] }>("/api/credentials");
}

export async function addCredential(input: {
  type: CredentialType;
  customName?: string;
  issuingBody?: string;
  credentialNumber?: string;
  expirationDate: string;
  file?: { uri: string; name: string; mimeType: string };
}) {
  const token = await getItem(TOKEN_KEY);
  const form = new FormData();
  form.append("type", input.type);
  if (input.customName) form.append("customName", input.customName);
  if (input.issuingBody) form.append("issuingBody", input.issuingBody);
  if (input.credentialNumber) form.append("credentialNumber", input.credentialNumber);
  form.append("expirationDate", input.expirationDate);
  if (input.file) {
    form.append("file", {
      uri: input.file.uri,
      name: input.file.name,
      type: input.file.mimeType,
    } as unknown as Blob);
  }

  const response = await fetch(`${API_URL}/api/credentials`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(body?.error ?? "Could not add credential", response.status);
  }
  return body as { credential: Credential };
}

/** Separate from request(): multipart needs fetch to set the Content-Type
 * boundary itself, so the JSON header the shared helper adds must not apply.
 * React Native's FormData takes a `{ uri, name, type }` descriptor instead of
 * a web File/Blob. */
export async function uploadCredentialFile(
  credentialId: string,
  file: { uri: string; name: string; mimeType: string }
) {
  const token = await getItem(TOKEN_KEY);
  const form = new FormData();
  form.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);

  const response = await fetch(`${API_URL}/api/credentials/${credentialId}/file`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(body?.error ?? "Upload failed", response.status);
  }
  return body as { ok: true };
}

/** Fetches the uploaded credential document and returns it as a data: URI.
 * There's no way to attach an Authorization header to a plain URL open (in-
 * app browser, Linking, etc.), so the file has to be fetched here — with the
 * Bearer token — and handed to the caller as a self-contained URI instead.
 * WebKit (and therefore expo-web-browser's in-app browser) can render both
 * images and PDFs directly from a data: URI, so this covers both without
 * needing a PDF-rendering dependency. */
export async function getCredentialFileDataUri(credentialId: string,source?:"document"|"receipt"): Promise<string> {
  const token = await getItem(TOKEN_KEY);
  const response = await fetch(API_URL+(source?"/api/employee/portal?"+source+"="+encodeURIComponent(credentialId):"/api/credentials/"+encodeURIComponent(credentialId)+"/file"), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body?.error ?? "Could not load document", response.status);
  }
  const mimeType = response.headers.get("content-type") ?? "application/octet-stream";
  // React Native's Blob implementation can't wrap a raw ArrayBuffer/
  // ArrayBufferView ("Creating blobs from 'ArrayBuffer' and
  // 'ArrayBufferView' are not supported") — the usual response.blob() +
  // FileReader.readAsDataURL() approach throws on-device even though it
  // works fine in a browser. Reading the response as an ArrayBuffer and
  // base64-encoding it directly (via the same base64-js helper React
  // Native's own internals use) sidesteps RN's Blob path entirely.
  const buffer = await response.arrayBuffer();
  return `data:${mimeType};base64,${fromByteArray(new Uint8Array(buffer))}`;
}

export type OpenShift = {
  id: string;
  startTime: string;
  endTime: string;
  requiredCount: number;
  signedUpCount: number;
  unit: { name: string };
  jobType: { name: string };
};

export function getOpenShifts() {
  return request<{ shifts: OpenShift[] }>("/api/schedule/open");
}

export function signUpForShift(shiftId: string) {
  return request<{ ok: true }>("/api/schedule/signup", {
    method: "POST",
    body: JSON.stringify({ shiftId }),
  });
}


export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  sentAt: string;
  readAt: string | null;
};

/** markRead marks everything read server-side after fetching; the returned
 * list still carries pre-read state so unread rows can be highlighted once. */
export function getNotifications(markRead = false) {
  return request<{ notifications: AppNotification[] }>(
    `/api/notifications${markRead ? "?markRead=1" : ""}`
  );
}

export type MessageThread = {
  id: string;
  firstName: string;
  lastName: string;
  title: string | null;
  unreadCount: number;
};

export function getMessageThreads() {
  return request<{ threads: MessageThread[] }>("/api/messages/threads");
}

export type Message = {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  sentAt: string;
};

export function getConversation(partnerId: string) {
  return request<{ messages: Message[] }>(`/api/messages/${partnerId}`);
}

export function sendMessage(recipientId: string, body: string) {
  return request<{ ok: true }>("/api/messages/send", {
    method: "POST",
    body: JSON.stringify({ recipientId, body }),
  });
}

export function registerPushToken(token: string) {
  return request<{ ok: true }>("/api/me/push-token", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export type TimeOffRequestType = "SICK" | "VACATION" | "LIFE_BALANCE" | "OTHER";
export type TimeOffRequestStatus = "PENDING" | "APPROVED" | "DENIED";

export type TimeOffRequest = {
  id: string;
  type: TimeOffRequestType;
  startDate: string;
  endDate: string;
  hours: number;
  reason: string | null;
  status: TimeOffRequestStatus;
  requestedAt: string;
};

// Total hours for the whole request, not per-day.
export const TIME_OFF_HOURS_OPTIONS = [2, 4, 6, 8, 10, 12, 16, 24] as const;

export function getTimeOffRequests() {
  return request<{ requests: TimeOffRequest[] }>("/api/timeoff");
}

export function requestTimeOff(
  type: TimeOffRequestType,
  startDate: string,
  endDate: string,
  hours: number,
  reason?: string
) {
  return request<{ request: TimeOffRequest }>("/api/timeoff", {
    method: "POST",
    body: JSON.stringify({ type, startDate, endDate, hours, reason }),
  });
}

export function withdrawTimeOffRequest(requestId: string) {
  return request<{ ok: true }>(`/api/timeoff/${requestId}`, {
    method: "DELETE",
  });
}

export type ManagerTimeOffRequest = TimeOffRequest & {
  user: { id: string; firstName: string; lastName: string; badgeNumber: string };
  reviewedBy: { firstName: string; lastName: string } | null;
};

export function getManagerTimeOffQueue() {
  return request<{ requests: ManagerTimeOffRequest[] }>("/api/manager/timeoff");
}

export function reviewTimeOffRequest(requestId: string, decision: "APPROVED" | "DENIED") {
  return request<{ ok: true }>(`/api/manager/timeoff/${requestId}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
}

export type ManagerCredential = {
  id: string;
  type: CredentialType;
  customName: string | null;
  expirationDate: string;
  user: { id: string; firstName: string; lastName: string; badgeNumber: string };
};

export type ManagerCredentialWorker = {
  id: string;
  firstName: string;
  lastName: string;
  badgeNumber: string;
};

export function getManagerCredentials() {
  return request<{
    credentials: ManagerCredential[];
    workersWithoutCredentials: ManagerCredentialWorker[];
  }>("/api/manager/credentials");
}

export type ManagerShiftAssignment = {
  id: string;
  status: string;
  user: { id: string; firstName: string; lastName: string; badgeNumber: string };
};

export type ManagerShift = {
  id: string;
  unitId: string;
  startTime: string;
  endTime: string;
  requiredCount: number;
  filledCount: number;
  isUnderstaffed: boolean;
  isOverstaffed: boolean;
  unit: { id: string; name: string };
  jobType: { name: string };
  assignments: ManagerShiftAssignment[];
};

export function getManagerSchedule(from?: string, to?: string) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const query = params.toString();
  return request<{ shifts: ManagerShift[] }>(`/api/manager/schedule${query ? `?${query}` : ""}`);
}

export type ManagerUnitWorker = {
  id: string;
  firstName: string;
  lastName: string;
  badgeNumber: string;
};

export function getUnitWorkers(unitId: string) {
  return request<{ workers: ManagerUnitWorker[] }>(
    `/api/manager/schedule/staff?unitId=${encodeURIComponent(unitId)}`
  );
}

export function offerShift(shiftId: string, workerId: string) {
  return request<{ ok: true }>("/api/manager/schedule/offer", {
    method: "POST",
    body: JSON.stringify({ shiftId, workerId }),
  });
}

export function reviewShiftPickup(assignmentId: string, decision: "APPROVED" | "DENIED") {
  return request<{ ok: true }>(`/api/manager/schedule/pickups/${assignmentId}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });
}

export { TOKEN_KEY };

export type EmployeeProfile={id:string;firstName:string;lastName:string;email:string;phone:string|null;nurseType:string;specialties:string[];serviceUnits:string[];pushRegistry:boolean;pushTravel:boolean};
export type EmployeeJob={id:string;contractId?:string|null;agencyListing:boolean;specialty:string;nurseType:string;unit:string;startsAt:string;endsAt:string;weeks:number|null;weeklyHours:number|null;remaining:number;client:{facilityName:string;city:string|null;state:string};response:{interestedAt:string|null;matchedAt:string|null;acceptedAt:string|null}|null};
export type SupplementalField={group:string;key:string;label:string;kind:"years"|"yesno"|"text"};
export type MobileQuestionnaire={revision:number;ratings:number[];options:{value:number;label:string}[];categoryOrder:string[];supplementalFields:SupplementalField[];supplementalResponses:Record<string,string>};
export type Assessment={id:string;title:string;sections:{title:string;items:string[]}[];ratings:number[];revision:number;questionnaireRevision?:number;questionnaire?:MobileQuestionnaire;version:string;submittedAt:string|null;approvedAt:string|null;closedAt:string|null;expires:string|null};
export type EmployeeCredential=Credential & {credentialNumber:string|null;reviewStatus:string;updatedAt:string};
export type Timecard={week?:string;ms?:number|null;corrections?:{id:string;warning?:string;submitted:string;reason:string;approved:boolean|null;times:string[]}[];requestId:string;workerId:string;name:string;facility:string;unit:string;when:string;state:string;actions:{kind:string;label:string}[];punches:{originalTime?:string|null;late?:boolean;label:string;time:string}[]};
export const recordTime=(requestId:string,kind:string,sequence:number)=>request<{ok:true}>("/api/employee/clock",{method:"POST",body:JSON.stringify({requestId,kind,sequence})});
export type EmployeeData={services?:string[];tasks?:Task[];today?:string;cards:Timecard[];profile:EmployeeProfile;jobs:EmployeeJob[];skills:{levels:string[];declaration:string;items:Assessment[]};credentials:EmployeeCredential[];checklist:{name:string;label:string;tone:string;agency:boolean;category:number;completed:string|null;expires:string|null}[];notifications:{section?:string;record?:string;requestId:string|null;credentialId:string|null;type:string;id:string;title:string;body:string|null;sentAt:string}[]};
export function getEmployeeData(){return request<EmployeeData>("/api/employee");}
export function employeeAction<T= {ok?:boolean;message?:string;version?:string}>(body:object){return request<T>("/api/employee",{method:"POST",body:JSON.stringify(body)});}
export function employeePush(token:string,remove=false){return request<{ok:boolean}>("/api/employee/push",{method:"POST",body:JSON.stringify({token,remove})});}
export async function employeeCredential(form:FormData,file?:{uri:string;name:string;mimeType?:string;file?:File}){
  if(file){
    if(Platform.OS==="web"){
      if(!file.file)throw new Error("Select a file from your device.");
      form.append("file",file.file,file.name);
    }else form.append("file",{uri:file.uri,name:file.name,type:file.mimeType??"application/octet-stream"} as unknown as Blob);
  }
  const token=await getItem(TOKEN_KEY);
  const response=await fetch(API_URL+"/api/employee",{method:"POST",headers:token?{Authorization:"Bearer "+token}:{},body:form});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new ApiError(body.error??"Could not save credential.",response.status);
  return body as {ok:boolean};
}

export const identity=()=>request<LoginResponse["user"]>("/api/employee/identity");
export type Hours={id:string;date:string;startsAt:string;endsAt:string;label:string};
export const getHours=()=>request<{today:string;saved:Hours[]}>("/api/employee/availability");
export const updateHours=(data:{remove:Hours}|{dates:string[];start:string;end:string})=>request<{added?:Hours[];skipped?:{date:string;reason:string}[];removed?:number}>("/api/employee/availability",{method:"POST",body:JSON.stringify(data)});
export type Worker={tasks?:Task[];checks:{id:string;name:string;key:string;version:string;completed:string|null;expires:string|null;facility:boolean}[];id:string;name:string;phone:string|null;role:string;specialties:string[];hours:string[]};
export type Candidate={worker:string;available:boolean;interested:boolean;clearance:string;declined:boolean;offer:string|null;accepted:string|null;retry:boolean};
export type StaffingRequest={confirmedNames?:string[];started?:boolean;shiftNotes?:string|null;volunteers?:{worker:string;name:string}[];id:string;version:string;facility:string;city:string|null;unit:string;role:string;specialty:string;when:string;weeks:number|null;weeklyHours:number|null;notes:string|null;listing:boolean;reviewed:boolean;quantity:number;remaining:number;candidates:Candidate[]};
export type Contract={id:string;worker:string;name:string;facility:string;unit:string;first:string;start:string;last:string;weeks:number;hours:number|null;dates:{id:string;when:string;status:string}[]};
export type Board={contracts?:Contract[];today:string;options:Record<string,string>;cards:Timecard[];workers:Worker[];requests:StaffingRequest[];push:boolean;alerts:{id:string;title:string;body:string|null;sentAt:string;payload:{requestId?:string;portalId?:string;workerId?:string}|null}[]};
export const getBoard=()=>request<Board>("/api/employee/admin");
export const manageShift=(body:object)=>request<{message:string}>("/api/employee/admin",{method:"POST",body:JSON.stringify(body)});

export type AdminProfile={firstName:string;lastName:string;email:string;phone:string};
export type AdminSettings=AdminProfile & {available:boolean;enabled:boolean;here:boolean};
const settingsPath="/api/employee/admin/settings";
export const getAdminSettings=(device?:string)=>request<AdminSettings>(settingsPath,{method:"POST",body:JSON.stringify({action:"status",device})});
export const updateAdminSettings=(change:({action:"profile"} & Omit<AdminProfile,"email">)|{action:"enable";device:string}|{action:"disable"})=>
  request<{ok:true}>(settingsPath,{method:"POST",body:JSON.stringify(change)});

export type Task={id:string;name:string;group:string;due:string;href:string};
export const workspace=(body:object)=>request<{message:string}>("/api/employee/workspace",{method:"POST",body:JSON.stringify(body)});
export type PortalSummary={
  referral:{code?:string;applications:number;activated:number};
  preferencesByWorker:{id:string;portalPreferences:{location:string;workType:string;shift:string}|null}[];
  catalog:[string,string][];options:[string,string][];workTypes:string[];preferredShifts:string[];supportCategories:string[];expenseCategories:string[];
  submissionKey:string;preferences:{location:string;workType:string;shift:string}|null;
  documentKinds:Record<string,string>;statusLabels:Record<string,string>;
  requests:{id:string;kind:string;subject:string;category:string;name:string;status:string;next:string[];details:string;reviewNote:string|null;updatedAt:string;receiptMime:string|null;assignmentId:string|null;amountCents:number|null;expenseDate:string|null}[];
  documents:{workerId:string;id:string;title:string;documentDate:string;kind:string}[];
};
export const portalSummary=()=>request<PortalSummary>("/api/employee/portal?summary=1");
export type Attachment=import("expo-document-picker").DocumentPickerAsset;
export async function savePortal(values:Record<string,string>,file?:Attachment){
  const token=await getItem(TOKEN_KEY);
  if(!token)throw new Error("Sign in again.");
  const form=new FormData();
  for(const [key,value] of Object.entries(values))form.append(key,value);
  if(file){
    if(Platform.OS==="web"&&file.file)form.append("file",file.file,file.name);
    else form.append("file",{uri:file.uri,name:file.name,type:file.mimeType??"application/octet-stream"} as unknown as Blob);
  }
  const response=await fetch(API_URL+"/api/employee/portal",{method:"POST",headers:{Authorization:"Bearer "+token,"x-employee-portal":"1"},body:form});
  const body=await response.json().catch(()=>null);
  if(!response.ok||!body?.ok)throw new ApiError(body?.error??"Refresh to confirm the change.",response.status);
}

export type OnboardingView={
  version:string;eligible:boolean;admin:boolean;
  orders:{id:string;label:string}[];
  stages:{key:string;title:string;state:string;info:string;owner:string;due:string;done:boolean;dateAllowed:boolean;actions:{id:string;label:string}[]}[];
  history:{step:string;action:string;at:string;by:string}[];
};
export function onboarding(worker:string,order:string,command?:object){
  const query="order="+encodeURIComponent(order)+(worker?"&worker="+encodeURIComponent(worker):"");
  return request<OnboardingView>("/api/employee/onboarding?"+query,command?
    {method:"POST",headers:{"x-onboarding":"1"},body:JSON.stringify(command)}:{});
}
export type Applicant={id:string;firstName:string;lastName:string;email:string;specialty:string;additionalSpecialties:string[];nurseType:string;preference:string};
export const applications=()=>request<{applications:Applicant[]}>("/api/employee/admin/applications");
export const reviewApplication=(id:string,action:"invite"|"decline")=>request<{message:string}>("/api/employee/admin/applications",{method:"POST",body:JSON.stringify({id,action})});
