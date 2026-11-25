# 03 — Course & Service Catalog Inventory

UniGerman operates an educational e-commerce model featuring **100 discrete service products** spanning the entire academic migration lifecycle. All products are priced in Egyptian Pounds (EGP), ranging from **EGP 450.00** to **EGP 45,500.00**.

All catalog items are served from a single client-side query (`GET /api/get_products`) with product imagery hosted on an integrated **PocketBase** backend (`/pb/api/files/products/<recordId>/<filename>`).

---

## 1. Master Category Summary & Price Spectrum

| Category Filter | Total Items | Min Price (EGP) | Max Price (EGP) | Verified Sample Products & Pricing |
| :--- | :---: | :---: | :---: | :--- |
| **Accommodation** | 9 | EGP 950.00 | EGP 25,500.00 | *Lease Agreement Review* (EGP 950.00)<br>*Premium Housing Search* (EGP 11,400.00)<br>*Accommodation Guarantee Package* (EGP 25,500.00) |
| **Administrative Services** | 11 | EGP 1,400.00 | EGP 19,200.00 | *APS Documentation Preparation* (EGP 3,700.00)<br>*APS Interview Preparation* (EGP 4,600.00)<br>*Blocked Account & Insurance Setup* (EGP 19,200.00) |
| **Career Services** | 4 | EGP 5,500.00 | EGP 33,700.00 | *Job Search Consultation Germany* (EGP 5,500.00)<br>*Internship Search Service* (EGP 20,100.00)<br>*Business Consulting for Students* (EGP 33,700.00) |
| **Consultations** | 11 | EGP 450.00 | EGP 17,300.00 | *Quick Online Consultation* (EGP 450.00)<br>*Extended Online Consultation* (EGP 1,850.00)<br>*Career Path Consultation* (EGP 2,800.00)<br>*Country Comparison Service* (EGP 7,800.00) |
| **Document Services** | 11 | EGP 1,350.00 | EGP 38,300.00 | *German CV Creation* (EGP 1,350.00)<br>*Application Document Review* (EGP 1,900.00)<br>*Academic CV Creation* (EGP 3,700.00)<br>*Art & Design Portfolio Creation* (EGP 8,200.00) |
| **German Language** | 8 | EGP 650.00 | EGP 32,800.00 | *German Proficiency Assessment* (EGP 650.00)<br>*German Language Guidance* (EGP 1,350.00)<br>*German Interview Training* (EGP 2,350.00)<br>*Complete Language Support Program* (EGP 32,800.00) |
| **Premium Services** | 6 | EGP 18,200.00 | EGP 41,000.00 | *Germany Arrival Support Package* (EGP 18,200.00)<br>*Elite Full-Service Package* (EGP 32,000.00)<br>*Complete Integration Plan* (EGP 41,000.00) |
| **Travel Services** | 5 | EGP 950.00 | EGP 23,700.00 | *Complete Departure Package* (EGP 6,400.00)<br>*Complete Travel Plan* (EGP 8,200.00)<br>*Complete Travel & Arrival Package* (EGP 23,700.00) |
| **University Services** | 20 | EGP 2,800.00 | EGP 21,000.00 | *Annual Study Plan* (EGP 10,000.00)<br>*Complete Germany Study Plan* (EGP 11,900.00)<br>*Bachelor's Degree Package* (EGP 14,600.00) |
| **VIP Services** | 4 | EGP 36,400.00 | EGP 45,500.00 | *One-Year Mentoring in Germany* (EGP 36,400.00)<br>*VIP Family Package* (EGP 43,700.00)<br>*Turnkey Relocation Package* (EGP 45,500.00) |
| **Visa Services** | 11 | EGP 1,850.00 | EGP 27,400.00 | *Embassy Interview Preparation* (EGP 3,200.00)<br>*Embassy Appointment Booking Support* (EGP 9,100.00)<br>*Complete Visa Solution* (EGP 13,700.00)<br>*Visa Rejection Appeal (Remonstration)* (EGP 27,400.00) |
| **TOTAL** | **100 Items** | **EGP 450.00** | **EGP 45,500.00** | **Complete Academic Migration Pipeline** |

---

## 2. Product Detail & Interactive Cart Integration

### Dynamic Route Structure: `/products/<slug>`
When browsing any of the 100 products, users access a dedicated page featuring:
- **Breadcrumbs:** `Courses / <Product Name>` (`Courses` links back to `/products`).
- **Media Asset:** Served directly from PocketBase with an overlaid category pill.
- **Price Tag:** Formatted in Egyptian currency (e.g. `EGP 32,800.00`).
- **Interactive Enrollment Component:**
  - Initial state: High-contrast `Enroll Now` button.
  - On click: Adds item to the global cart, increments the header badge counter, and transforms into a quantity control stepper:
    ```text
    [ - ]  1  [ + ]     [ Proceed to Checkout ]
    ```
  - `Proceed to Checkout` navigates directly to `/create-order`.

---

## 3. Detailed Category Breakdown

### 3.1 German Language (8 Products)
Directly targets the linguistic requirements of German universities (CEFR A1 to C1):
1. **German Proficiency Assessment (EGP 650.00):** Comprehensive diagnostic exam assessing CEFR level across grammar, reading comprehension, writing, and speaking. (Default pre-populated item in new checkout sessions).
2. **German Language Guidance (EGP 1,350.00):** 1-on-1 personalized advisory outlining self-study schedules, materials, and exam milestones.
3. **German Interview Training (EGP 2,350.00):** Intensive mock sessions preparing students for university oral admissions and embassy visa interviews.
4. **German Learning Roadmap (EGP 3,200.00):** Structured timeline matching target intake dates with language course requirements.
5. **Language School Enrollment (EGP 5,000.00):** Official placement and admission into recognized German language institutes in Germany.
6. **Language Course Selection Service (EGP 10,900.00):** Comparative institutional analysis based on location, visa-compliant intensive hours, and tuition rates.
7. **Language School to University Pathway (EGP 15,500.00):** Dual-admission strategy pairing intensive language preparation in Germany with conditional university admission.
8. **Complete Language Support Program (EGP 32,800.00):** All-inclusive tutoring and mentoring from A1 beginner through B2/C1 fluency with official exam drills (Goethe/TestDaF).

### 3.2 Consultations (11 Products)
Tiered advisory options ranging from rapid online Q&A to in-person parent sessions:
- **Quick Online Consultation (EGP 450.00):** Rapid 15–20 minute session for urgent questions.
- **Standard Online Consultation (EGP 950.00):** 45-minute in-depth academic profiling.
- **Extended In-Person Consultation (EGP 1,850.00):** 90-minute face-to-face meeting at New Cairo or Maadi branches.
- **Career Path Consultation (EGP 2,800.00):** Evaluating high-demand professions in the German economy against the student's background.
- **Parent Consultation Session (EGP 2,400.00):** Dedicated session for parents addressing security, cost of living, blocked accounts, and health insurance.
- **Country Comparison Service (EGP 7,800.00):** In-depth structural comparison of higher education in Germany vs. UK, USA, Austria, and Canada.
- **One-Month Germany Prep Advisory (EGP 17,300.00):** Intensive 4-week guidance immediately preceding departure.

### 3.3 University Services (20 Products)
Admissions handling for private, state, and technical universities:
- **Annual Study Plan (EGP 10,000.00):** Comprehensive 12-month roadmap for university selection and test preparation.
- **Complete Germany Study Plan (EGP 11,900.00):** Tailored degree program matching and admission strategy.
- **Bachelor's Degree Package (EGP 14,600.00):** Complete application management for undergraduate programs across German universities.
- **Master's Degree Strategy & Filing Packages:** Customized packages for graduate and research degrees.
- **Studienkolleg Placement Services:** Application and entrance exam (Aufnahmeprüfung) preparation for Egyptian Thanaweya Amma holders.
- **UniAssist Application Handling:** Official document authentication, VPD conversion, and portal submission.

### 3.4 Administrative Services (11 Products)
Bureaucratic and financial setup in compliance with German regulations:
- **APS Documentation Preparation (EGP 3,700.00):** Compiling and certifying academic records for the German Academic Evaluation Centre (APS).
- **APS Interview Preparation (EGP 4,600.00):** Coaching for technical and academic subject interviews.
- **Blocked Account & Insurance Setup (EGP 19,200.00):** Opening a German Sperrkonto (via Expatrio, Fintiba, or Coracle) and enrolling in statutory health insurance (TK / Barmer).
- **City Registration (Anmeldung) & German Tax ID Guidance:** Support for local municipality registration upon arrival.

### 3.5 Accommodation Services (9 Products)
Navigating Germany's competitive student housing market:
- **Lease Agreement Review (EGP 950.00):** Legal check of German rental contracts (Mietvertrag) and deposit terms (Kaution).
- **WG & Shared Flat Application Drafting:** Custom German inquiry messages for WG-Gesucht and Immobilienscout24.
- **Premium Housing Search (EGP 11,400.00):** Active city-wide search and landlord liaison.
- **Accommodation Guarantee Package (EGP 25,500.00):** Full concierge securing verified student housing prior to flight departure.

### 3.6 Visa Services (11 Products)
Managing the Cairo German Embassy student visa pipeline:
- **Embassy Interview Preparation (EGP 3,200.00):** Comprehensive simulation covering study plans, financial proof, and language readiness.
- **Embassy Appointment Booking Support (EGP 9,100.00):** Monitoring and scheduling German Embassy waitlist appointments.
- **Complete Visa Solution (EGP 13,700.00):** Full dossier compilation, form completion, motivation letter tailoring, and submission preparation.
- **Visa Rejection Appeal / Remonstration (EGP 27,400.00):** Legal analysis of rejection notices and formal remonstration letter drafting to the German Federal Foreign Office.

### 3.7 Premium & VIP Concierge Services (10 Products)
High-touch, turnkey relocation packages:
- **Germany Arrival Support Package (EGP 18,200.00):** Airport reception, local SIM card, public transit pass, and city orientation.
- **Elite Full-Service Package (EGP 32,000.00):** University placement, visa filing, and arrival support combined.
- **Complete Integration Plan (EGP 41,000.00):** Total academic, legal, and residential settlement management.
- **One-Year Mentoring in Germany (EGP 36,400.00):** Ongoing academic tutoring and life advisory during the student's first two semesters.
- **VIP Family Package (EGP 43,700.00):** Accompanying family members' visas, relocation, and housing.
- **Turnkey Relocation Package (EGP 45,500.00):** Top-tier concierge service managing every aspect of the transition.
