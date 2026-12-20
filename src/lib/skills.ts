// Every published revision is immutable; saved rating positions are tied to it.
import catalogData from "./skill-catalog-2026-12.json";
type DetailKind="years"|"text"|"yesno";
type DetailField={group:string;key:string;label:string;kind:DetailKind};
type CatalogItem={label:string;kind:"rating"|DetailKind;key?:string};
type CatalogTemplate={name:string;revision:number;categories:{title:string;items:CatalogItem[]}[]};
const masterCatalog:Record<string,CatalogTemplate>=catalogData as Record<string,CatalogTemplate>;
const templateFor=(code:string)=>Object.hasOwn(masterCatalog,code)?masterCatalog[code]:undefined;
export const MAX_SKILL_RATINGS=500;
export const levels=["No experience","Limited experience · Requires assistance","Performs with minimal assistance","Performs independently","Expert · Can teach others"];
export const declaration="I attest that these ratings accurately describe my own experience. They are not independent validation of my clinical skills.";
export const specialties:Record<string,string>={
  RN:"General RN",PACU:"PACU · Phase I & II",PREOP:"Preoperative nursing",ICU:"ICU / Critical care · CVICU",
  TELE:"Telemetry / Progressive care",MEDSURG:"Medical-surgical nursing",ED:"Emergency department",
  OR:"Operating room",GI:"Endoscopy / GI",ASC:"Ambulatory surgery",
  ...Object.fromEntries(Object.entries(masterCatalog).filter(([code])=>!["PACU","ICU","TELE","MEDSURG","ED","OR","GI"].includes(code)).map(([code,t])=>[code,t.name])),
};
const questionnaires:Record<string,string>={
RN:`Admission|Patient identification|Health history|Medication reconciliation|Allergy assessment|Baseline vital signs|Functional status|Communication needs|Advance directive review
Assessment|Respiratory assessment|Cardiovascular assessment|Neurological examination|Abdominal assessment|Skin inspection|Peripheral circulation assessment|Pain assessment|Mental status assessment
Safety|Fall risk screening|Pressure injury prevention|Aspiration precautions|Seizure precautions|Restraint documentation|Safe patient handling|Environmental safety checks|Safety event reporting
Infection prevention|Hand hygiene|Personal protective equipment|Isolation precautions|Sterile field maintenance|Sharps disposal|Exposure reporting|Equipment disinfection|Specimen handling
Medication practice|Barcode verification|High-alert medication double checks|Dose calculations|Patient education|Oral medication administration|Subcutaneous injections|Intramuscular injections|Adverse reaction recognition
Infusions and access|Peripheral IV assessment|IV insertion|Smart infusion pumps|Central line dressing care|Blood sampling|Infiltration recognition|Compatibility review|Blood product checks
Basic care|Oral care|Bathing assistance|Repositioning|Mobility assistance|Toileting support|Feeding assistance|Intake and output tracking|Urinary catheter care
Clinical changes|Early warning scores|Trend interpretation|Rapid response activation|Code team roles|Sepsis screening|Acute confusion recognition|Hypoglycemia recognition|Escalation to provider
Communication|Bedside handoff|Structured escalation|Telephone orders|Interpreter services|Care conferences|Delegation|Patient advocacy|Conflict management
Care coordination|Care plan updates|EHR charting|Transfer documentation|Discharge readiness|Teach-back|Home equipment coordination|Follow-up planning|Confidential record handling`,
PACU:`Airway management and respiratory support|Airway patency assessment|Obstruction recognition|Airway adjunct monitoring|Oxygen delivery devices|Capnography interpretation|Ventilated patient handoff|Extubation support|Sleep apnea precautions
Hemodynamic monitoring|Noninvasive blood pressure trending|Arterial waveform assessment|Perfusion checks|Postoperative hypotension recognition|Hypertension recognition|Rhythm monitoring|Fluid balance review|Blood loss assessment
Anesthesia recovery|General anesthesia handoff|Monitored anesthesia care recovery|Spinal anesthesia recovery|Epidural recovery|Emergence delirium screening|Residual sedation assessment|Delayed emergence recognition|Postanesthesia nausea assessment
Neurological assessment|Level of consciousness|Pupil checks|Motor assessment|Sensory assessment|New deficit recognition|Orientation screening|Neurosurgical baseline comparison|Sedation scoring
Pain management|Numeric pain assessment|Behavioral pain assessment|Multimodal analgesia monitoring|Opioid response assessment|Patient-controlled analgesia checks|Nonpharmacologic comfort measures|Chronic pain handoff|Reassessment documentation
Regional anesthesia and nerve blocks|Block identification|Block site inspection|Sensory level assessment|Motor recovery monitoring|Limb protection teaching|Peripheral catheter checks|Local anesthetic toxicity recognition|Block discharge education
Postoperative complications|Hemorrhage recognition|Hypothermia assessment|Urinary retention screening|Wound dehiscence recognition|Nausea and vomiting reassessment|Respiratory depression recognition|Surgical drain evaluation|Compartment syndrome recognition
Emergency interventions|Rapid response coordination|Code cart readiness|Laryngospasm recognition|Anaphylaxis recognition|Malignant hyperthermia response roles|Reintubation assistance|Resuscitation documentation|Critical care transfer
Surgical specialty recovery|Orthopedic recovery|Abdominal surgery recovery|ENT recovery|Vascular surgery recovery|Urologic recovery|Gynecologic recovery|Ophthalmic recovery|Spine surgery recovery
Pediatric recovery|Age-appropriate vital signs|Weight-based safety checks|Pediatric airway observation|Pediatric pain scales|Emergence agitation assessment|Family reunification|Pediatric hydration review|Caregiver teaching
Discharge criteria|Phase I recovery scoring|Phase II readiness review|Ambulation safety|Oral intake assessment|Voiding requirement review|Escort confirmation|Written discharge instructions|Inpatient handoff
Equipment and medication management|Bedside monitor setup|Infusion pump programming|Suction readiness|Active warming equipment|Sequential compression devices|Reversal agent monitoring|Vasoactive infusion handoff|Controlled substance reconciliation`,
PREOP:`Intake|Two-identifier check|Procedure confirmation|Surgeon confirmation|Laterality review|Arrival time documentation|Escort identification|Preferred language screening|Baseline functional status
History|Previous anesthesia complications|Family anesthesia history|Airway history|Sleep apnea screening|Cardiac history|Pulmonary history|Bleeding history|Implanted device history
Readiness|Fasting history|Last oral intake documentation|Medication reconciliation|Allergy and sensitivity review|Anticoagulant plan verification|Diabetes plan verification|Home medication instructions review|Substance use screening
Assessment|Baseline vital signs|Height and weight verification|Skin assessment|Neurovascular baseline|Pain baseline|Mobility screening|Fall risk assessment|Anxiety assessment
Records and consent|Procedure consent verification|Anesthesia consent verification|Blood product consent review|History and physical currency|Advance directive coordination|Interpreter documentation|Guardian authorization|Consent discrepancy escalation
Testing|Lab result reconciliation|Pregnancy testing workflow|Point-of-care glucose testing|ECG availability|Imaging availability|Type and screen review|Abnormal result escalation|Outside record retrieval
Preparation|Surgical site marking verification|Skin preparation documentation|Personal belongings management|Dental appliance review|Contact lens removal check|Gown and linen preparation|Warming measures|Compression device fitting
Access and medications|Vascular access assessment|Peripheral IV placement|Difficult access escalation|Preoperative orders review|Antibiotic timing coordination|Premedication checks|Sedation monitoring|IV fluid reconciliation
Special populations|Pediatric preparation|Caregiver involvement|Cognitive impairment support|Bariatric equipment coordination|Isolation preparation|Regional block support|High-risk anesthesia escalation|Interpreter-assisted teaching
Transfer and teaching|Procedure expectations|Postoperative pain education|Breathing exercise education|Mobility expectations|Discharge planning|Readiness checklist completion|Operating room handoff|Delay communication`,
ICU:`Critical assessment|Organ system assessment|Perfusion trending|Sedation target review|Delirium screening|Critical lab escalation|Fluid balance interpretation|Daily goal review|Deterioration recognition
Mechanical ventilation|Ventilator mode recognition|Alarm assessment|Airway pressure trending|Endotracheal tube checks|Tracheostomy care|Blood gas interpretation|Weaning readiness assessment|Extubation support
Hemodynamics|Arterial line leveling|Waveform interpretation|Central venous pressure monitoring|Cardiac output trending|Pulmonary artery catheter monitoring|Shock pattern recognition|Peripheral perfusion reassessment|Vasopressor response monitoring
Cardiac care|Continuous ECG interpretation|Pacing system checks|Cardioversion support|Defibrillator readiness|Postarrest monitoring|Mechanical circulatory support handoff|Cardiac surgery drain surveillance|Chest pain escalation
Neurological care|Glasgow Coma Scale|Pupillary assessment|Stroke scale assessment|Intracranial pressure monitoring|External ventricular drain checks|Seizure monitoring|Spinal precautions|Sedation interruption assessment
Renal and metabolic|Hourly urine output trending|Acute kidney injury recognition|Continuous renal replacement monitoring|Dialysis access assessment|Electrolyte replacement monitoring|Insulin infusion monitoring|Acid-base assessment|Temperature management
Complex medications|Vasoactive infusions|Continuous sedation|Analgesic infusions|Neuromuscular blockade monitoring|Anticoagulation monitoring|Concentrated electrolyte safety|Infusion compatibility mapping|High-alert handoff
Lines and devices|Central line maintenance|Arterial sampling|Chest tube monitoring|Enteral tube checks|Drain output assessment|Invasive device necessity review|Pressure injury device checks|Bedside procedure support
Critical illness prevention|Sepsis surveillance|Ventilator-associated event prevention|Central line infection prevention|Catheter infection prevention|Prone positioning teamwork|Early mobility coordination|Nutrition tolerance assessment|Thrombosis prevention review
Coordination|Critical transport preparation|Multidisciplinary rounds|Family meetings|Goals of care documentation|End-of-life comfort care|Organ donation referral workflow|ICU admission handoff|Step-down readiness`,
TELE:`Telemetry equipment|Monitor setup|Lead placement|Signal quality checks|Artifact identification|Alarm settings review|Battery management|Transport monitor handoff|Central station communication
Rhythm interpretation|Sinus rhythms|Atrial fibrillation|Atrial flutter|Supraventricular tachycardia|Ventricular ectopy|Ventricular tachycardia|Heart blocks|Paced rhythms
ECG assessment|12-lead acquisition|Rate calculation|PR interval review|QRS duration review|QT interval monitoring|ST change recognition|Rhythm strip documentation|Comparison with prior tracings
Cardiac symptoms|Chest pain assessment|Palpitation assessment|Syncope assessment|Orthostatic vital signs|Dyspnea assessment|Peripheral edema grading|Perfusion assessment|Symptom and rhythm correlation
Heart failure|Daily weight trends|Fluid restriction education|Diuretic response monitoring|Activity tolerance|Oxygen needs assessment|Heart failure symptom teaching|Sodium education|Readmission risk review
Postprocedure care|Cardiac catheterization handoff|Access site monitoring|Distal pulse checks|Hematoma recognition|Pacemaker site checks|Ablation recovery|Postcardioversion monitoring|Activity restriction teaching
Medication monitoring|Rate control therapy|Antiarrhythmic therapy|Heparin infusion checks|Anticoagulant teaching|Electrolyte monitoring|Blood pressure medication review|Bleeding surveillance|Medication reconciliation
Progressive respiratory care|Continuous oximetry|Oxygen device assessment|Noninvasive ventilation checks|Tracheostomy assessment|Airway clearance support|Breathing effort trending|Aspiration risk screening|Respiratory escalation
Progressive care surveillance|Frequent neurological checks|Step-down admission assessment|Sepsis screening|Renal function trends|Blood glucose monitoring|Rapid response activation|ICU transfer handoff|Emergency equipment checks
Transitions|Remote monitoring communication|Rhythm event handoff|Cardiac rehabilitation referral|Ambulation with telemetry|Home monitoring teaching|Medication teach-back|Follow-up coordination|Discharge documentation`,
MEDSURG:`Admission and planning|Admission reconciliation|Baseline mobility|Skin risk assessment|Pain history|Nutrition screening|Cognitive assessment|Care plan prioritization|Discharge barrier screening
Surgical care|Postoperative handoff|Incision inspection|Drain assessment|Dressing changes|Postoperative bowel function|Incentive spirometry coaching|Early ambulation|Venous thrombosis surveillance
Wound care|Wound measurement|Pressure injury documentation|Negative pressure dressing monitoring|Ostomy pouch care|Wound drainage assessment|Moisture management|Offloading support|Home dressing teaching
Respiratory care|Breath sound assessment|Oxygen therapy checks|Inhaler teaching|Pulmonary hygiene|Pneumonia surveillance|Aspiration precautions|Sputum collection|Respiratory therapy coordination
Gastrointestinal care|Abdominal assessment|Nasogastric tube monitoring|Enteral feeding checks|Swallow screening|Bowel regimen evaluation|GI bleeding recognition|Ostomy output monitoring|Diet progression teaching
Renal and endocrine|Urinary catheter maintenance|Bladder scanning|Dialysis scheduling|Fluid status review|Insulin safety checks|Glucose trend review|Diabetes teaching|Renal diet education
Medication and IV care|Medication reconciliation|Peripheral IV care|Secondary infusions|IV antibiotic monitoring|Anticoagulant monitoring|Transfusion monitoring|Controlled medication handoff|Discharge medication review
Mobility and safety|Fall risk planning|Gait aid use|Safe transfers|Orthopedic precautions|Splint and cast checks|Neurovascular checks|Physical therapy coordination|Restorative care planning
Complex medical care|Infection surveillance|Isolation protocols|Delirium prevention|Withdrawal screening|Seizure precautions|Palliative care support|Rapid response escalation|Change in condition communication
Care coordination|Multi-patient prioritization|Delegation and follow-up|Interdisciplinary rounds|Family education|Home equipment needs|Home health referral|Skilled facility handoff|Discharge teach-back`,
ED:`Triage|Acuity assignment|Chief complaint history|High-risk presentation recognition|Arrival vital signs|Waiting room reassessment|Ambulance handoff|Immediate isolation screening|Triage documentation
Resuscitation|Code team roles|Emergency equipment checks|Airway team support|Defibrillator readiness|Resuscitation charting|Postarrest transfer|Rapid infuser safety|Family support during emergencies
Trauma|Trauma activation workflow|Primary survey teamwork|Secondary survey documentation|Spinal motion precautions|Hemorrhage recognition|Neurovascular reassessment|Trauma specimen handling|Trauma transfer coordination
Cardiovascular emergencies|Chest pain triage|12-lead acquisition|Acute ECG change recognition|Cardiac alert coordination|Rhythm surveillance|Syncope evaluation support|Shock recognition|Cardiology handoff
Neurological emergencies|Stroke alert workflow|Last known well documentation|Stroke scale assessment|Seizure precautions|Head injury reassessment|Acute confusion screening|Pupil assessment|Neurosurgical transfer
Respiratory emergencies|Distress recognition|Oxygen delivery equipment|Capnography monitoring|Noninvasive ventilation support|Airway cart readiness|Intubation assistance|Ventilator transport|Respiratory reassessment
Emergency procedures|Procedural sedation monitoring|Fracture reduction support|Splint checks|Laceration repair support|Wound irrigation support|Emergency vascular access|Lumbar puncture assistance|Chest tube setup
Special populations|Pediatric triage|Weight verification|Obstetric emergency recognition|Geriatric fall assessment|Safeguarding concerns escalation|Forensic evidence handling|Language access|Disability accommodation
Behavioral and toxicology|Suicide risk screening|De-escalation|Observation safety|Restraint reassessment|Intoxication assessment|Withdrawal monitoring|Poison center coordination|Exposure decontamination workflow
Department flow|Sepsis alert workflow|Critical result communication|Emergency imaging coordination|Boarding patient care|Interfacility handoff|Disaster triage roles|Return precaution teaching|Discharge readiness`,
OR:`Room readiness|Case cart verification|Preference card review|Table and accessory setup|Suction checks|Equipment readiness|Supply expiration review|Implant availability|Emergency equipment location
Patient safety|Identity verification|Consent reconciliation|Site marking check|Laterality confirmation|Allergy precautions|Team briefing|Time-out participation|Debrief documentation
Sterile practice|Sterile supply opening|Packaging integrity review|Sterilization indicator review|Sterile field surveillance|Break in technique response|Gown and glove assistance|Traffic control|Contaminated instrument handling
Positioning|Supine positioning|Prone positioning|Lateral positioning|Lithotomy positioning|Beach chair positioning|Pressure point protection|Nerve injury prevention|Position reassessment
Counts and specimens|Initial count|Closing count|Count discrepancy escalation|Sharps accountability|Specimen identification|Specimen preservation coordination|Frozen section workflow|Chain of custody documentation
Surgical equipment|Electrosurgical safety|Return electrode checks|Smoke evacuation|Tourniquet documentation|Endoscopic tower setup|Robotic equipment readiness|Laser precautions|Radiation protection
Circulating duties|Surgical preparation documentation|Drape support|Intraoperative medication labeling|Fluid accounting|Implant traceability|Sterile team supply support|Intraoperative handoff|Relief count coordination
Specialty cases|Orthopedic cases|General surgery|Gynecologic surgery|Urology cases|Vascular cases|Neurosurgical cases|ENT cases|Ophthalmic cases
Emergency readiness|Surgical fire prevention|Malignant hyperthermia team roles|Hemorrhage response coordination|Power failure contingency|Emergency conversion support|Cardiac arrest teamwork|Exposure reporting|Unplanned transfer
Case completion|Dressing documentation|Drain identification|Transfer safety|PACU handoff|Instrument disposition|Room turnover|Environmental cleaning verification|Operative record reconciliation`,
GI:`Intake|Procedure verification|Consent confirmation|Bowel preparation history|Fasting review|Anticoagulation instructions review|Allergy review|Sedation history|Escort confirmation
Preprocedure screening|Baseline assessment|Airway screening|Sleep apnea risk review|Cardiopulmonary history|Implanted device review|Diabetes plan review|IV readiness|High-risk referral
Room preparation|Scope inventory|Scope identification|Video processor setup|Suction readiness|Insufflation equipment|Irrigation system checks|Accessory tracking|Emergency equipment checks
Sedation monitoring|Sedation assessment|Oxygen monitoring|Capnography observation|Vital sign trends|Consciousness assessment|Respiratory depression recognition|Sedation documentation|Anesthesia handoff
Upper GI procedures|Upper endoscopy assistance|Esophageal dilation support|Upper GI biopsy handling|Bleeding control equipment readiness|Foreign body retrieval assistance|Feeding tube procedure support|Variceal procedure support|Upper GI recovery assessment
Lower GI procedures|Colonoscopy assistance|Sigmoidoscopy assistance|Polypectomy support|Lower GI biopsy handling|Specimen location documentation|Patient repositioning|Bowel preparation documentation|Postprocedure bleeding surveillance
Advanced endoscopy|ERCP support|Endoscopic ultrasound support|Stent procedure support|Fluoroscopy precautions|Fine needle specimen coordination|Advanced resection support|Contrast reaction recognition|Pancreatitis symptom recognition
Infection prevention|Bedside precleaning workflow|Leak testing documentation|Scope transport|Reprocessing traceability|High-level disinfection records|Clean storage checks|Single-use device handling|Exposure escalation
Recovery|Airway reassessment|Abdominal distention assessment|Pain reassessment|Perforation warning sign recognition|Nausea assessment|Hydration assessment|Recovery scoring|Unexpected admission handoff
Discharge and follow-up|Sedation restrictions teaching|Diet instructions review|Medication restart instruction review|Warning sign teaching|Pathology follow-up coordination|Escort handoff|Discharge documentation|Follow-up call documentation`,
ASC:`Scheduling and screening|Preoperative phone screening|Procedure eligibility review workflow|Medical history collection|Anesthesia referral coordination|Outside records review|Transportation planning|Home support assessment|Cancellation communication
Arrival|Patient identification|Consent review|Insurance paperwork routing|Fasting confirmation|Medication review|Site marking confirmation|Pregnancy screening coordination|Escort verification
Preoperative care|Vital sign assessment|Glucose testing|Peripheral IV placement|Allergy precautions|Preoperative medication checks|Warming measures|Anxiety support|Procedure handoff
Procedural safety|Time-out participation|Positioning assistance|Equipment readiness|Sterile field monitoring|Surgical fire precautions|Specimen labeling|Sedation monitoring support|Procedure documentation
Specialty services|Ophthalmology cases|Hand surgery cases|Podiatry cases|Orthopedic arthroscopy|ENT procedures|Pain management procedures|Plastic surgery cases|General surgery cases
Phase I recovery|Anesthesia handoff|Airway assessment|Respiratory monitoring|Hemodynamic trending|Emergence assessment|Nausea management evaluation|Pain reassessment|Phase transition scoring
Phase II recovery|Oral intake review|Ambulation safety|Voiding criteria assessment|Dressing checks|Neurovascular assessment|Regional block education|Home equipment teaching|Discharge readiness scoring
Emergency readiness|Code response roles|Emergency supplies review|Malignant hyperthermia preparedness|Unexpected bleeding recognition|Unplanned admission coordination|EMS activation workflow|Hospital transfer documentation|Family notification coordination
Discharge|Medication instructions|Activity restriction teaching|Wound care teaching|Fall prevention education|Return precautions|Caregiver teach-back|Follow-up appointments|Safe departure documentation
Quality and operations|Postoperative calls|Escalation of reported symptoms|Infection surveillance|Adverse event reporting|Medication reconciliation audits|Controlled substance accountability|Turnover readiness|End-of-day safety checks`,
};
// PACU revision 2 covers a broader perioperative competency inventory. Revision 1 stays immutable.
const pacuV2=`Cardiovascular|Recovery after abdominal aortic aneurysm (AAA) repair|Recovery after implantable cardioverter-defibrillator (ICD) insertion|Cardioversion|Cardiac rhythm interpretation and dysrhythmia care|Malignant hyperthermia response|Temporary and permanent pacemakers|TAVR/TAVI postoperative care|Vascular surgery recovery|Arterial line monitoring|Swan-Ganz / pulmonary artery catheter care|Central venous pressure (CVP) monitoring
Respiratory|Chest tube management and insertion/removal assistance|New tracheostomy care|Laryngospasm recognition and response|Pulmonary artery pressure monitoring|Pneumothorax and hemothorax care|Assisting with rapid intubation|Recovery after thoracotomy, lobectomy or pneumonectomy|Mechanical ventilator management|CO₂ monitoring (capnography)
Neurological|Glasgow Coma Scale (GCS)|Heating and cooling blankets|Hypothermia protocol|Intracranial pressure (ICP) monitoring|Sedation levels and scoring|Seizure care|Spine precautions|NIH Stroke Scale (NIHSS)
Orthopedic|Continuous passive motion (CPM) equipment|Phantom limb pain after amputation|Total joint replacement recovery|Traction management
Gastrointestinal|Colostomy and ileostomy care|ERCP recovery|Enteral tube insertion and management (NG, GJ, J, PEG, Dobhoff)
Renal and genitourinary|AV fistula and shunt management|Nephrostomy tube care|Postoperative urinary retention
Endocrine|Hypoglycemia and hyperglycemia|IV insulin infusion protocols
Wound and drain care|Surgical drain management|Surgical incision assessment|Negative-pressure wound therapy (wound VAC)
Shock and trauma|Burn patient care|Injury Severity Score (ISS)|Major trauma care|Recognition and management of shock|Trauma code response|Traumatic amputation care
Infection prevention and immunocompromise|Isolation precautions and infection prevention|Oncology patient care and precautions
IV therapy and vascular access|Arterial line management|Blood and blood product transfusion|Central venous and implanted line care|Phlebotomy|Peripheral IV insertion
Medication knowledge|Anesthetic agents|Antiarrhythmic medications|Anticoagulant medications|Antihypertensive medications|Antiseizure medications|Benzodiazepines|Emergency medications|Opioid analgesics|Nitrates|Nonopioid analgesics|Patient-controlled analgesia (PCA)|Procedural sedation|Reversal medications|Corticosteroids|Non-titrated vasoactive infusions (excluding heparin)|Titrated vasoactive infusions (excluding heparin)
Professional and perioperative practice|Fall risk evaluation and prevention|National Patient Safety Goals and core measures|Patient and caregiver education|Phase I PACU care|Phase II PACU care|Recovery and care of ICU patients|Pressure injury risk assessment and prevention|Least-restrictive restraint use|Universal Protocol and procedural time-out
Age-specific patient care|Neonates and infants|Toddlers and preschool-age children|School-age children|Adolescents|Young and middle-aged adults|Older adults and geriatric patients
Electronic health records|Allscripts|GE healthcare record systems|Barcoded medication administration (BCMA)|Cerner|Computerized provider order entry (CPOE)|Eclipsys|Epic|McKesson|Other electronic charting systems|MEDITECH`;
// ICU revision 2 adds comprehensive cardiovascular and critical care skills.
const icuV2=`Critical assessment and escalation|Head-to-toe assessment of critically ill patients|Recognition of acute clinical deterioration|Trend vital signs and tissue perfusion|Interpret and escalate critical laboratory results|Arterial blood gas and acid-base interpretation|Daily fluid balance and intake/output review|Organ dysfunction and multisystem organ failure|Critical care transport and handoff
Resuscitation and circulatory collapse|Cardiac and respiratory arrest response (ACLS team roles)|Electrical cardioversion and defibrillation assistance|Sepsis recognition and septic shock care|Management of cardiogenic shock|Management of hemorrhagic or hypovolemic shock|Management of anaphylaxis and allergic shock|Management of neurogenic shock|Trauma resuscitation and stabilization|Rapid infuser and massive transfusion protocol|Malignant hyperthermia response
Hemodynamics and rhythm surveillance|Continuous ECG and dysrhythmia recognition|Interpret 12-lead ECG findings|Acute coronary syndrome and myocardial infarction care|Recognition of cardiac tamponade|Arterial catheter leveling, zeroing and waveform assessment|Central venous pressure measurement|Pulmonary artery catheter assessment|Cardiac output and index monitoring|Noninvasive venous oxygen saturation monitoring (SvO2)|Temporary and permanent pacemaker care|Epicardial pacing wire assessment|Femoral or arterial sheath removal and site monitoring
Cardiothoracic surgery and transplant|Receive immediate open-heart postoperative patient directly from OR|Manage open-heart postoperative patient following initial stabilization|Recognize and respond to emergency open-chest conditions|Monitor mediastinal drains and postoperative cardiac bleeding|Care following thoracic surgery|Chest trauma assessment|Heart transplant postoperative care|Lung transplant postoperative care|Recognition and escalation of transplant rejection
Mechanical circulatory support|Intra-aortic balloon pump (IABP) management|Left ventricular assist device (LVAD) care|Right ventricular assist device (RVAD) care|Biventricular assist device (BiVAD) care|Percutaneous ventricular support (Impella)|ECMO patient management without circuit responsibilities|ECMO circuit monitoring and management within authorized role
Respiratory support and pulmonary emergencies|Acute respiratory distress syndrome (ARDS) care|Invasive mechanical ventilation and alarm assessment|Endotracheal tube monitoring and airway suction|Ventilator weaning and extubation support|CPAP and bilevel noninvasive ventilation|Heated high-flow oxygen systems (including AIRVO)|End-tidal carbon dioxide monitoring|Inhaled nitric oxide monitoring|New tracheostomy care|Established tracheostomy maintenance|Pneumothorax and hemothorax surveillance|Chest tube insertion assistance and drainage system management|Pulmonary embolism care including prescribed thrombolytic therapy|Safe prone positioning of critically ill patients|Early mobility in patients receiving respiratory support
Neurocritical care|Neurological assessment including pupils and Glasgow Coma Scale|NIH Stroke Scale (NIHSS) assessment|Acute ischemic and hemorrhagic stroke care|Stroke-related alteplase therapy and monitoring|Stroke-related tenecteplase therapy and monitoring|Traumatic brain injury care|Spinal cord injury and spinal precautions|Intracranial pressure monitoring|External ventricular drain care|Lumbar cerebrospinal fluid drain care|Post-craniotomy surveillance|Seizure and status epilepticus monitoring|Targeted temperature management and fever control|Brain death evaluation support and organ donation referral
Renal support, GI and endocrine care|Acute kidney injury and hourly urine output monitoring|Continuous renal replacement therapy (CRRT) and equipment management|Hemodialysis access care and treatment support|Peritoneal dialysis patient care|Ultrafiltration monitoring|Nephrostomy tube care|Enteral nutrition and abdominal tube/drain management|Rectal tube or fecal management system care|Bariatric postoperative nursing|Liver transplant patient care|Pancreas transplant patient care|Diabetic ketoacidosis, hyperosmolar states and hypoglycemia|Continuous IV insulin protocol management|Electrolyte replacement and monitoring
Infusion and medication competencies|Titrate and monitor IV antiarrhythmics|Anticoagulant therapy (oral, subcutaneous and IV)|Antihypertensive medication monitoring|Continuous IV vasoactive infusions and authorized IV push administration|IV nitrate therapy titration|Continuous IV sedation and analgesia|Procedural sedation administration and monitoring within scope|Continuous neuromuscular blocking agent monitoring|Train-of-four assessment|Administration of antineoplastic chemotherapy within verified competency|High-alert medication checks and infusion compatibility|Blood product administration and reaction surveillance
Vascular access and procedures|Peripheral intravenous catheter placement and care|Venipuncture and phlebotomy|PICC dressing and catheter maintenance|Central venous catheter maintenance|Assist with central venous access insertion|Arterial blood sampling|Smart pump programming and infusion safety|Sterile bedside procedure assistance and time-out
Infection, skin and wound prevention|Transmission-based isolation and protective environments including HEPA precautions|Care of patients with communicable infections|Prevention and recognition of healthcare-associated infections|Central line-associated bloodstream infection prevention (CLABSI)|Ventilator-associated pneumonia prevention (VAP)|Catheter-associated urinary tract infection prevention (CAUTI)|Care of immunosuppressed and neutropenic patients|Pressure injury risk assessment and prevention|Burn wound care|Burn surface area assessment and resuscitation monitoring|Inhalation injury recognition and care|Negative-pressure wound therapy
Comfort, cognition and safety|Spontaneous awakening trials and sedation safety|Richmond Agitation-Sedation Scale (RASS)|Critical-Care Pain Observation Tool (CPOT)|ICU delirium assessment using ICDSC|Alcohol or substance withdrawal and overdose monitoring|Suicide risk precautions and observation|Safe physical restraints and medication-related restraint monitoring|Patient and family education|Goals of care and end-of-life support|Charge nurse responsibilities and escalation
Population-specific nursing|Neonatal and infant care|Toddler and preschool-age care|School-age pediatric care|Adolescent care|Young and middle-aged adult care|Older adult and geriatric care
Electronic charting systems|Epic EHR|Oracle Health / Cerner|McKesson clinical systems|MEDITECH EHR|Allscripts / Altera clinical systems|GE clinical charting systems|Other electronic health record platforms|Barcode medication administration`;
export const latestRevision=(code:string)=>templateFor(code)?.revision??1;
export const isExpandedIcu=(code:string,revision:number)=>code==="ICU"&&revision===2;
export const assessmentTitle=(code:string,revision:number)=>
  code==="ICU"&&revision===1?"ICU / Critical care (original version)":specialties[code]??code;
export const isExpandedPacu=(code:string,revision:number)=>code==="PACU"&&revision===2;
export function sections(code:string,revision=1){
  const template=templateFor(code);
  if(template?.revision===revision)return template.categories.map(c=>({
    title:c.title,items:c.items.filter(i=>i.kind==="rating").map(i=>i.label)
  })).filter(c=>c.items.length);
  return (isExpandedPacu(code,revision)?pacuV2:isExpandedIcu(code,revision)?icuV2:revision===1&&Object.hasOwn(questionnaires,code)?questionnaires[code]:"").split("\n").filter(Boolean).map(line=>{
    const [title,...items]=line.split("|");
    return {title,items};
  });
}
export const skills=(code:string,revision=1)=>sections(code,revision).flatMap(s=>s.items);
const pacuLevels=[
  {value:1,label:"No experience · Needs training and supervision"},
  {value:2,label:"Intermittent experience · May need support"},
  {value:3,label:"Proficient · Works independently"},
  {value:4,label:"Expert · Can teach and supervise"},
];
export const ratingOptions=(code:string,revision:number)=>isExpandedPacu(code,revision)?pacuLevels:levels.map((label,value)=>({value,label}));
export const ratingLabel=(code:string,revision:number,value:number)=>ratingOptions(code,revision).find(o=>o.value===value)?.label??"Not rated";
export function sectionForRating(groups:{items:string[]}[],position:number){
  if(!groups.length)return 0;
  let start=0;
  for(let i=0;i<groups.length;i++){
    const end=start+groups[i].items.length;
    if(position>=start&&position<end)return i;
    start=end;
  }
  return groups.length-1;
}
export function ratingsValid(code:string,revision:number,ratings:number[],attest:boolean){
  const count=skills(code,revision).length;
  const options=new Set(ratingOptions(code,revision).map(o=>o.value));
  return count>0&&ratings.length===count&&ratings.every(v=>options.has(v)||!attest&&v===-1);
}
// Released employee apps use the original 0–4 protocol. Translate new PACU scores
// at the boundary; the website and database always retain the new 1–4 meanings.
export const toLegacyMobileRatings=(code:string,revision:number,ratings:number[])=>isExpandedPacu(code,revision)?ratings.map(v=>v===1?0:v):ratings;
export const fromLegacyMobileRatings=(code:string,revision:number,ratings:number[])=>isExpandedPacu(code,revision)?ratings.map(v=>v===0?1:v===1?2:v):ratings;

export const pacuDetailFields=[
  {group:"Practice settings · years of experience",key:"icuYears",label:"ICU",kind:"years"},
  {group:"Practice settings · years of experience",key:"inpatientYears",label:"Inpatient PACU",kind:"years"},
  {group:"Practice settings · years of experience",key:"ambulatoryYears",label:"Outpatient / ambulatory PACU",kind:"years"},
  {group:"Practice settings · years of experience",key:"painYears",label:"Pain management department",kind:"years"},
  {group:"Practice settings · years of experience",key:"pediatricYears",label:"Pediatric PACU",kind:"years"},
  {group:"Practice settings · years of experience",key:"prePostYears",label:"Preoperative / postoperative",kind:"years"},
  {group:"Additional electronic charting experience",key:"otherEmr1",label:"Other EHR system",kind:"text"},
  {group:"Additional electronic charting experience",key:"otherEmr2",label:"Additional EHR system",kind:"text"},
  {group:"Additional electronic charting experience",key:"emrConversion",label:"Experience with EHR conversion",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"bls",label:"BLS",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"acls",label:"ACLS",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"pals",label:"PALS",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"ccrn",label:"CCRN",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"telemetry",label:"Telemetry certificate",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"capaCpan",label:"CAPA or CPAN",kind:"yesno"},
  {group:"Current certifications (self-reported)",key:"otherCert",label:"Other certification",kind:"text"},
] as const;
export type AssessmentDetails=Record<string,string>;
// The existing pacuDetails JSON database column is used for all versioned
// supplemental responses; legacy PACU keys remain unchanged.
export type PacuDetails=AssessmentDetails;
export function detailFields(code:string,revision:number):readonly DetailField[]{
  if(isExpandedPacu(code,revision))return pacuDetailFields;
  const template=templateFor(code);
  if(template?.revision!==revision)return [];
  return template.categories.flatMap(c=>c.items.flatMap(i=>i.kind==="rating"||!i.key?[]:[{
    group:c.title,key:i.key,label:i.label,kind:i.kind
  }]));
}
function parseDetails(fields:readonly DetailField[],input:unknown):AssessmentDetails|null{
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const result:AssessmentDetails={};
  const byKey=new Map(fields.map(f=>[f.key,f]));
  for(const [key,raw] of Object.entries(input)){
    const field=byKey.get(key);
    if(!field||typeof raw!=="string"||raw.length>160)return null;
    const value=raw.trim();
    if(!value)continue;
    if(field.kind==="yesno"&&value!=="yes"&&value!=="no")return null;
    if(field.kind==="years"&&(!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)||Number(value)>80))return null;
    result[key]=value;
  }
  return result;
}
export const parsePacuDetails=(input:unknown)=>parseDetails(pacuDetailFields,input);
export const readPacuDetails=(input:unknown)=>parsePacuDetails(input)??{};
export const parseAssessmentDetails=(code:string,revision:number,input:unknown)=>parseDetails(detailFields(code,revision),input);
export const readAssessmentDetails=(code:string,revision:number,input:unknown)=>parseAssessmentDetails(code,revision,input)??{};
// Additive mobile protocol: keep the immutable version's actual score values and
// supplemental fields, while older app builds still receive their legacy fields.
export function mobileQuestionnaire(code:string,revision:number,ratings:number[],details:unknown){
  const fields=detailFields(code,revision);
  const template=templateFor(code);
  const categoryOrder=template?.revision===revision?template.categories.map(c=>c.title):
    [...new Set([...sections(code,revision).map(c=>c.title),...fields.map(f=>f.group)])];
  return {revision,ratings,options:ratingOptions(code,revision),categoryOrder,
    supplementalFields:fields,supplementalResponses:readAssessmentDetails(code,revision,details)};
}

export const pacuDetailValue=(kind:string,value:string)=>kind==="yesno"?(value==="yes"?"Yes":"No"):kind==="years"?value+" years":value;

// A revision upgrade must be lossless: any touched, signed, closed or approved
// record keeps the version under which its responses were created.
export function untouchedUpgrade(record:{specialty:string;revision:number;ratings:number[];pacuDetails:unknown;closedAt:Date|null;submittedAt:Date|null;approvedAt:Date|null}){
  const revision=latestRevision(record.specialty);
  if(revision<=record.revision||record.closedAt||record.submittedAt||record.approvedAt)return null;
  if(record.pacuDetails!=null&&(typeof record.pacuDetails!=="object"||Array.isArray(record.pacuDetails)||Object.keys(record.pacuDetails).length))return null;
  const oldCount=skills(record.specialty,record.revision).length;
  if(!oldCount||record.ratings.length!==oldCount||record.ratings.some(v=>v!==-1))return null;
  const ratings=skills(record.specialty,revision).map(()=>-1);
  return ratings.length?{revision,ratings}:null;
}

export function anniversary(date:string){
  const d=new Date(date);
  d.setUTCFullYear(d.getUTCFullYear()+1);
  if(d.getUTCDate()!==Number(date.slice(-2)))d.setUTCDate(0);
  return d;
}
