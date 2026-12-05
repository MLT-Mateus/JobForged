const jobStatuses = ["Rascunho", "Publicada", "Pausada", "Encerrada", "Arquivada"] as const;
export type JobStatus = (typeof jobStatuses)[number];
export type ProcessStage = { id: string; name: string; required: boolean };
export type Language = { language: string; level: string };
export type Job = {
  schemaVersion?:number; remoteScope?:string; noPrerequisites?:boolean; positions?:number; example?:boolean; colorToken?:number; resumeRequired?:boolean; acceptApplications?:boolean; hasUnpublishedChanges?:boolean; portalReady?:boolean; publishedVersion?:number;
  pcd:string;salaryRange:string;journey:string;description:string;attributions:string;contactEmail:string;contactPhone:string;contactWhatsapp:string;
  branchIds: string[];
  version?: number; id: string; organizationId: string; createdAt: string; updatedAt: string; status: JobStatus;
  title: string; area: string; level: string; contractType: string; modality: string; country: string; state: string; city: string;
  summary: string; responsibilities: string[]; requirements: string[]; experience: string; weeklyHours: string; schedule: string;
  salaryMin: string; salaryMax: string; currency: string; salaryConfidential: boolean;
  softSkills: string[]; differentiators: string[]; certifications: string[]; education: string; languages: Language[];
  benefits: string[]; additionalBenefits: string; careerPlan: string; performanceReviews: boolean; promotionPossible: boolean;
  teamDescription: string; reportsTo: string; teamSize: string; tools: string[]; methodology: string; challenges: string;
  openingReason: string; autonomy: string; hierarchy: string;
  stages: ProcessStage[]; technicalTest: boolean; interviewTypes: string[]; applicationDeadline: string; responseSla: string; lgpd: boolean;
  responsibleId: string; currentStep: number; applicationsCount: number;
};
export type Candidate = { id:string; organizationId:string; jobId:string; createdAt:string; updatedAt:string; status:string; name:string; email:string; skills:string[]; stage:string; score:number; location:string; resume:string; notes:string; history:string[] };
export type AutomationRule = { id:string; name:string; trigger:string; condition:string; action:string; active:boolean };
export type JobSettings = { aiScreening:boolean; advanceScore:number; rejectScore:number; highFitNotification:boolean; visibility:"Pública"|"Restrita"; acceptApplications:boolean; resumeRequired:boolean; coverLetter:boolean; anonymous:boolean; applicationLimit:number; positions:number; autoClose:boolean; notifications:string[]; slug:string; metaDescription:string; shareTitle:string; questions:{id:string;label:string;type:string;required:boolean}[]; rules:AutomationRule[] };

export const emptyJob = (organizationId=""):Job => ({
  schemaVersion:2,remoteScope:'',noPrerequisites:false,positions:1,example:false,colorToken:0,resumeRequired:true,acceptApplications:true,
  pcd:"",salaryRange:"",journey:"",description:"",attributions:"",contactEmail:"",contactPhone:"",contactWhatsapp:"",branchIds:[],id:"",organizationId,createdAt:"",updatedAt:"",status:"Rascunho",title:"",area:"",level:"",contractType:"",modality:"",country:"Brasil",state:"",city:"",
  summary:"",responsibilities:[],requirements:[],experience:"",weeklyHours:"",schedule:"",salaryMin:"",salaryMax:"",currency:"BRL",salaryConfidential:false,
  softSkills:[],differentiators:[],certifications:[],education:"",languages:[],benefits:[],additionalBenefits:"",careerPlan:"",performanceReviews:false,promotionPossible:false,
  teamDescription:"",reportsTo:"",teamSize:"",tools:[],methodology:"",challenges:"",openingReason:"",autonomy:"",hierarchy:"",stages:[],technicalTest:false,interviewTypes:[],applicationDeadline:"",responseSla:"",lgpd:false,responsibleId:"",currentStep:0,applicationsCount:0
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const textItems = (value: unknown[]) => value.filter((item): item is string => typeof item === "string");

/** Read both legacy and current vacancy documents from the private jobs API. */
export function readJobRecord(value: unknown): Job | null {
  if (!isRecord(value)) return null;
  const { id, organizationId } = value;
  const status = jobStatuses.find((state) => state === value.status);
  if (typeof id !== "string" || !uuid.test(id) || typeof organizationId !== "string" || !uuid.test(organizationId) || !status) return null;

  const defaults = emptyJob(organizationId);
  const fields = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
    const field = value[key];
    if (Array.isArray(fallback)) return [key, Array.isArray(field) ? textItems(field) : fallback];
    if (typeof fallback === "number") return [key, typeof field === "number" && Number.isSafeInteger(field) ? field : fallback];
    return [key, typeof field === typeof fallback ? field : fallback];
  }));
  const job: Job = { ...defaults, ...fields, id, organizationId, status };
  const { languages, stages, schemaVersion, version, publishedVersion, portalReady, hasUnpublishedChanges } = value;

  if (typeof value.description !== "string") job.description = job.summary;
  if (typeof value.attributions !== "string") job.attributions = job.responsibilities.join("\n");
  if (Array.isArray(languages)) {
    job.languages = languages.filter((item): item is Language => isRecord(item) && typeof item.language === "string" && typeof item.level === "string");
  }
  if (Array.isArray(stages)) {
    job.stages = stages.filter((item): item is ProcessStage => isRecord(item) && typeof item.id === "string" && typeof item.name === "string" && typeof item.required === "boolean");
  }
  job.schemaVersion = schemaVersion === 2 ? 2 : undefined;
  if (typeof version === "number" && Number.isSafeInteger(version)) job.version = version;
  if (typeof publishedVersion === "number" && Number.isSafeInteger(publishedVersion)) job.publishedVersion = publishedVersion;
  if (typeof portalReady === "boolean") job.portalReady = portalReady;
  if (typeof hasUnpublishedChanges === "boolean") job.hasUnpublishedChanges = hasUnpublishedChanges;
  return job;
}
