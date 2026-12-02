# 10. Diagrama de Banco de Dados e Contexto Completo para IA — Sistema COPER 3.0

> **Propósito deste documento:** fornecer uma referência técnica completa, fiel ao schema real em [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma), otimizada para ser anexada como **contexto para outra IA** (ou desenvolvedor) ao gerar migrations, queries Prisma, SQL bruto, endpoints, seeds ou testes sem risco de alucinar colunas, enums, chaves estrangeiras ou regras de negócio.

---

## 1. Resumo Executivo para Prompt / Contexto Rápido de IA

Copie o bloco abaixo quando quiser dar contexto imediato a uma IA sobre o banco do projeto:

```text
Projeto: Sistema COPER 3.0 (FMP - Faculdade Municipal de Palhoça)
SGBD: PostgreSQL 16 (provider = "postgresql")
ORM: Prisma Client (schema em backend/prisma/schema.prisma)
Convenção de nomes:
  - Modelos/campos no Prisma: PascalCase / camelCase
  - Tabelas/colunas no PostgreSQL: snake_case (via @map / @@map)
Chaves primárias: String UUID v4 (@id @default(uuid())) em todas as 12 tabelas
Domínios (12 tabelas, 6 enums):
  1. Identidade & Auth: users, refresh_tokens, password_reset_tokens
  2. Arrecadação & Campanhas: campaigns, priority_items, donations, donation_items
  3. Acadêmico (Cursos & FIFO): courses, classrooms, enrollments, attendances
  4. Fé Pública & Auditoria: certificates
Invariantes críticas:
  - Apenas UserRole = ALUNO ativo (is_active = true) recebe horas (> 0).
  - Homologação de doação calcula horas pela regra da campanha:
    min(soma(donation_items.quantity) * campaigns.hours_per_unit, campaigns.hours_limit).
    users.total_hours_earned e users.semester_hours_limit são APENAS consulta e não entram no cálculo.
  - donations.hours_earned e certificates.hours gravam o mesmo valor calculado.
  - Enrollment em turma usa trava de capacidade (ACTIVE vs WAITLIST FIFO) com unique (classroom_id, student_id).
  - Frequência usa upsert diário com unique (classroom_id, student_id, class_date).
```

---

## 2. Visão Geral dos Domínios e Dependências

```mermaid
flowchart LR
    subgraph Auth["Domínio 1: Identidade e Sessão"]
        U["users"]
        RT["refresh_tokens"]
        PRT["password_reset_tokens"]
    end

    subgraph Doacoes["Domínio 2: Arrecadação e Campanhas"]
        CA["campaigns"]
        PI["priority_items"]
        D["donations"]
        DI["donation_items"]
    end

    subgraph Academico["Domínio 3: Cursos e Diário FIFO"]
        CO["courses"]
        CL["classrooms"]
        EN["enrollments"]
        AT["attendances"]
    end

    subgraph Auditoria["Domínio 4: Certificados e Fé Pública"]
        CE["certificates"]
    end

    U --> RT
    U --> PRT
    U -->|"doador / recebedor / validador"| D
    CA --> PI
    CA --> D
    D --> DI
    D -.->|"1:1 opcional"| CE

    U -->|"instrutor"| CO
    CO --> CL
    CL --> EN
    U -->|"aluno"| EN
    CL --> AT
    U -->|"aluno"| AT
    EN -.->|"1:1 opcional"| CE
    U -->|"titular"| CE
```

---

## 3. Diagrama Entidade-Relacionamento (DER Completo)

Nomes exatos das **12 tabelas** e **colunas SQL (`snake_case`)** conforme mapeado no PostgreSQL:

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "possui"
    users ||--o{ password_reset_tokens : "solicita"
    users ||--o{ donations : "doa (user_id)"
    users ||--o{ donations : "valida (validated_by_user_id)"
    users ||--o{ donations : "recebe no balcao (received_by_id)"
    users ||--o{ courses : "ministra (instructor_id)"
    users ||--o{ enrollments : "matricula-se (student_id)"
    users ||--o{ attendances : "frequenta (student_id)"
    users ||--o{ certificates : "titular (user_id)"

    campaigns ||--o{ priority_items : "destaca"
    campaigns ||--o{ donations : "vincula (campaign_id)"
    donations ||--|{ donation_items : "contem"
    donations ||--o| certificates : "emite declaracao (donation_id)"

    courses ||--o{ classrooms : "abre turmas"
    classrooms ||--o{ enrollments : "agrupa inscricoes"
    classrooms ||--o{ attendances : "registra chamadas"
    enrollments ||--o| certificates : "emite diploma (enrollment_id)"

    users {
        string id PK "UUID"
        string name
        string email UK
        string cpf UK "11 digitos ou COMUNIDADE_SEM_LOGIN"
        string password_hash
        UserRole role "ALUNO / PROFESSOR / COPER / EMPRESARIO / CIVIL"
        string matricula UK "Nullable"
        string address "Nullable"
        string phone "Nullable"
        boolean is_active "Default true"
        float semester_hours_limit "Nullable - apenas consulta"
        float total_hours_earned "Default 0 - apenas consulta"
        datetime created_at
        datetime updated_at
    }

    campaigns {
        string id PK "UUID"
        string title
        string description
        CampaignStatus status "ACTIVE / FUTURE / CLOSED"
        datetime start_date
        datetime end_date "Nullable"
        float hours_limit "Nullable - max horas por doacao"
        string donation_unit "Default unidades (ex: kg, unidades, cestas)"
        float hours_per_unit "Default 1 (horas por unidade)"
        string conversion_rules "Nullable - texto descritivo"
        boolean is_urgent "Default false"
        datetime created_at
        datetime updated_at
    }

    priority_items {
        string id PK "UUID"
        string campaign_id FK
        string name
        float goal "Nullable"
        string urgency_level "Default NORMAL (NORMAL / MEDIA / ALTA)"
        boolean is_urgent "Default false"
        datetime created_at
        datetime updated_at
    }

    donations {
        string id PK "UUID"
        string user_id FK "Cascade"
        DonationStatus status "PENDING / APPROVED / REJECTED"
        string validated_by_user_id FK "Nullable"
        float hours_earned "Default 0"
        string auth_hash UK "UUID"
        string rejection_reason "Nullable"
        string evidence_url "Nullable"
        string campaign_id FK "Nullable"
        string received_by_id FK "Nullable"
        string donor_name "Nullable - doador avulso/civil"
        string donor_cpf "Nullable - doador avulso/civil"
        string observation "Nullable"
        datetime created_at
        datetime updated_at
    }

    donation_items {
        string id PK "UUID"
        string donation_id FK "Cascade"
        string description
        string category "Ex: ALIMENTOS, HIGIENE, ROUPAS, LIVROS"
        float quantity "Aceita fracoes > 0 (ex: 0.5 kg)"
        string unit "Nullable - Default unidades"
        datetime created_at
        datetime updated_at
    }

    courses {
        string id PK "UUID"
        string title
        string description
        string instructor_id FK
        int workload_hours
        float min_attendance_pct "Default 75.0"
        CourseStatus status "DRAFT / OPEN / IN_PROGRESS / FINISHED"
        datetime created_at
        datetime updated_at
    }

    classrooms {
        string id PK "UUID"
        string course_id FK "Cascade"
        string code "Nullable"
        int max_capacity
        datetime start_date
        datetime end_date
        datetime enrollment_start_date "Nullable"
        datetime enrollment_end_date "Nullable"
        datetime cancellation_deadline "Nullable"
        float min_grade "Default 7.0"
        CourseStatus status "DRAFT / OPEN / IN_PROGRESS / FINISHED"
        datetime created_at
        datetime updated_at
    }

    enrollments {
        string id PK "UUID"
        string classroom_id FK "Cascade"
        string student_id FK "Cascade"
        EnrollmentStatus status "ACTIVE / WAITLIST / CANCELLED / COMPLETED / FAILED"
        int waitlist_position "Nullable"
        float attendance_percentage "Nullable"
        float grade_a1 "Nullable"
        float grade_a2 "Nullable"
        float grade_a3 "Nullable"
        float final_grade "Nullable"
        datetime enrolled_at
        datetime created_at
        datetime updated_at
    }

    attendances {
        string id PK "UUID"
        string classroom_id FK "Cascade"
        string student_id FK "Cascade"
        datetime class_date
        boolean is_present "Default false"
        string notes "Nullable"
        datetime created_at
        datetime updated_at
    }

    certificates {
        string id PK "UUID"
        string user_id FK "Cascade"
        DocType type "DONATION_DECLARATION / COURSE_CERTIFICATE"
        string auth_hash UK "UUID ou token curto seed"
        string validation_url
        string title
        string description "Nullable"
        float hours "Nullable"
        json metadata "Nullable"
        datetime issued_at
        string donation_id FK "UK Nullable SetNull"
        string enrollment_id FK "UK Nullable SetNull"
        datetime created_at
        datetime updated_at
    }

    refresh_tokens {
        string id PK "UUID"
        string token UK
        string user_id FK "Cascade"
        datetime expires_at
        boolean revoked "Default false"
        datetime created_at
    }

    password_reset_tokens {
        string id PK "UUID"
        string token UK
        string user_id FK "Cascade"
        datetime expires_at
        datetime used_at "Nullable"
        datetime created_at
    }
```

---

## 4. Enums do Schema (`Prisma` e `PostgreSQL`)

| Enum | Valores Exatos | Onde é Usado | Observações de Domínio |
| :--- | :--- | :--- | :--- |
| `UserRole` | `ALUNO`, `PROFESSOR`, `COPER`, `EMPRESARIO`, `CIVIL` | `users.role` | Apenas `ALUNO` acumula horas (`total_hours_earned`) e requer `@aluno.fmpsc.edu.br` + `matricula` no cadastro. Padrão: `CIVIL`. |
| `DonationStatus` | `PENDING`, `APPROVED`, `REJECTED` | `donations.status` | Toda doação nasce `PENDING`. Reprovação exige `rejection_reason`. Aprovação gera registro em `certificates`. |
| `CampaignStatus` | `ACTIVE`, `FUTURE`, `CLOSED` | `campaigns.status` | **Importante:** o status real em runtime é recalculado por `computeCampaignStatus(startDate, endDate, status)` considerando o fuso `America/Sao_Paulo`, salvo quando já está `CLOSED` manualmente. |
| `CourseStatus` | `DRAFT`, `OPEN`, `IN_PROGRESS`, `FINISHED` | `courses.status`, `classrooms.status` | `classrooms` muda de `OPEN` para `IN_PROGRESS` na primeira chamada registrada e vai para `FINISHED` no encerramento da turma. |
| `EnrollmentStatus` | `ACTIVE`, `WAITLIST`, `CANCELLED`, `COMPLETED`, `FAILED` | `enrollments.status` | `ACTIVE` ocupa vaga (`max_capacity`); `WAITLIST` usa fila FIFO em `waitlist_position` (`1, 2, 3...`). No fechamento vira `COMPLETED` ou `FAILED`. |
| `DocType` | `DONATION_DECLARATION`, `COURSE_CERTIFICATE` | `certificates.type` | `DONATION_DECLARATION` para doações homologadas (Modelos 1 e 2); `COURSE_CERTIFICATE` para diplomas de curso (Modelo 3). |

---

## 5. Dicionário Técnico Completo (Prisma ⇄ PostgreSQL)

> Use esta seção para mapear exatamente o nome em TypeScript/Prisma (`camelCase`) para o nome da coluna no banco (`snake_case`), especialmente ao escrever `prisma.$queryRaw`.

### 5.1. `User` → tabela `users`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | Gerado automaticamente |
| `name` | `name` | `String` | `NOT NULL` | Nome completo |
| `email` | `email` | `String` | `UNIQUE`, `NOT NULL`, `IDX` | Alunos: `@aluno.fmpsc.edu.br` |
| `cpf` | `cpf` | `String` | `UNIQUE`, `NOT NULL`, `IDX` | 11 dígitos ou sentinel `COMUNIDADE_SEM_LOGIN` |
| `passwordHash` | `password_hash` | `String` | `NOT NULL` | Hash bcryptjs |
| `role` | `role` | `UserRole` | `DEFAULT 'CIVIL'`, `IDX` | Papel RBAC |
| `matricula` | `matricula` | `String?` | `UNIQUE`, `NULLABLE`, `IDX` | Obrigatória para `ALUNO` |
| `address` | `address` | `String?` | `NULLABLE` | Endereço (comum em `CIVIL`) |
| `phone` | `phone` | `String?` | `NULLABLE` | Telefone |
| `isActive` | `is_active` | `Boolean` | `DEFAULT true` | Trava `RN05`: se `false`, impede aprovação de horas e inscrição em cursos |
| `semesterHoursLimit` | `semester_hours_limit` | `Float?` | `NULLABLE` | **Apenas consulta/informativo**; não limita cálculo da doação |
| `totalHoursEarned` | `total_hours_earned` | `Float` | `DEFAULT 0` | **Apenas consulta**; incrementado na homologação (`hours_earned`), não entra no cálculo |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

**Relacionamentos de `User`:**
- `donations` (`@relation("UserDonations")` → `donations.user_id`)
- `validatedDonations` (`@relation("ValidatorDonations")` → `donations.validated_by_user_id`)
- `receivedDonations` (`@relation("ReceiverDonations")` → `donations.received_by_id`)
- `coursesTaught` (`@relation("InstructorCourses")` → `courses.instructor_id`)
- `enrollments` (`@relation("StudentEnrollments")` → `enrollments.student_id`)
- `attendances` (`@relation("StudentAttendances")` → `attendances.student_id`)
- `certificates` (`@relation("UserCertificates")` → `certificates.user_id`)
- `refreshTokens` (`refresh_tokens.user_id`)
- `passwordResetTokens` (`password_reset_tokens.user_id`)

---

### 5.2. `Campaign` → tabela `campaigns`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `title` | `title` | `String` | `NOT NULL` | Nome da campanha |
| `description` | `description` | `String` | `NOT NULL` | Descrição |
| `status` | `status` | `CampaignStatus` | `DEFAULT 'ACTIVE'` | Sempre cruzar com `computeCampaignStatus` |
| `startDate` | `start_date` | `DateTime` | `DEFAULT now()` | Data de início |
| `endDate` | `end_date` | `DateTime?` | `NULLABLE` | Data limite (`NULL` = sem prazo final) |
| `hoursLimit` | `hours_limit` | `Float?` | `NULLABLE` | **Máximo de horas que UMA doação pode gerar para um aluno** (`NULL` = sem teto) |
| `donationUnit` | `donation_unit` | `String` | `DEFAULT 'unidades'` | Unidade da doação na campanha (`kg`, `unidades`, `cestas`, `litros`) |
| `hoursPerUnit` | `hours_per_unit` | `Float` | `DEFAULT 1` | Equivalência em horas por 1 unidade recebida |
| `conversionRules` | `conversion_rules` | `String?` | `NULLABLE` | Texto explicativo exibido ao usuário |
| `isUrgent` | `is_urgent` | `Boolean` | `DEFAULT false` | Destaque de urgência |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.3. `PriorityItem` → tabela `priority_items`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `campaignId` | `campaign_id` | `String` | `FK → campaigns(id)`, `ON DELETE CASCADE` | — |
| `name` | `name` | `String` | `NOT NULL` | Nome do item prioritário |
| `goal` | `goal` | `Float?` | `NULLABLE` | Meta numérica opcional |
| `urgencyLevel` | `urgency_level` | `String` | `DEFAULT 'NORMAL'` | `'NORMAL'`, `'MEDIA'`, `'ALTA'` |
| `isUrgent` | `is_urgent` | `Boolean` | `DEFAULT false` | — |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.4. `Donation` → tabela `donations`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `userId` | `user_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | Doador (ou usuário técnico em doações avulsas sem login) |
| `status` | `status` | `DonationStatus` | `DEFAULT 'PENDING'`, `IDX` | `PENDING`, `APPROVED`, `REJECTED` |
| `validatedByUserId` | `validated_by_user_id` | `String?` | `FK → users(id)`, `NULLABLE`, `IDX` | Gestor COPER que homologou/reprovou |
| `hoursEarned` | `hours_earned` | `Float` | `DEFAULT 0` | Valor final homologado (igual a `certificates.hours`) |
| `authHash` | `auth_hash` | `String` | `UNIQUE`, `UUID`, `IDX` | Código verificador público |
| `rejectionReason` | `rejection_reason` | `String?` | `NULLABLE` | Obrigatório quando `status = REJECTED` |
| `evidenceUrl` | `evidence_url` | `String?` | `NULLABLE` | Ex: `/api/donations/{id}/evidence.jpg` |
| `campaignId` | `campaign_id` | `String?` | `FK → campaigns(id)`, `NULLABLE`, `IDX` | Define a regra de cálculo na aprovação |
| `receivedById` | `received_by_id` | `String?` | `FK → users(id)`, `NULLABLE`, `IDX` | Operador no balcão |
| `donorName` | `donor_name` | `String?` | `NULLABLE` | Nome informado em doações sem login / balcão |
| `donorCpf` | `donor_cpf` | `String?` | `NULLABLE` | CPF informado em doações sem login / balcão |
| `observation` | `observation` | `String?` | `NULLABLE` | Local de entrega / observação |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | Base dos filtros de relatório e retenção LGPD |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.5. `DonationItem` → tabela `donation_items`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `donationId` | `donation_id` | `String` | `FK → donations(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `description` | `description` | `String` | `NOT NULL` | Descrição do item |
| `category` | `category` | `String` | `NOT NULL`, `IDX` | Ex: `ALIMENTOS`, `HIGIENE`, `ROUPAS`, `LIVROS` |
| `quantity` | `quantity` | `Float` | `NOT NULL` | **Deve ser `> 0`**; aceita decimais `< 1` (ex: `0.5 kg`) |
| `unit` | `unit` | `String?` | `DEFAULT 'unidades'` | Preenchida por padrão com `campaigns.donation_unit` |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.6. `Course` → tabela `courses`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `title` | `title` | `String` | `NOT NULL` | Título do curso extracurricular |
| `description` | `description` | `String` | `NOT NULL` | Ementa / descrição |
| `instructorId` | `instructor_id` | `String` | `FK → users(id)`, `IDX` | Professor responsável (`PROFESSOR` ou `COPER`) |
| `workloadHours` | `workload_hours` | `Int` | `NOT NULL` | Carga horária inteira para o certificado (ex: `40`) |
| `minAttendancePct` | `min_attendance_pct` | `Float` | `DEFAULT 75.0` | Frequência mínima para aprovação |
| `status` | `status` | `CourseStatus` | `DEFAULT 'OPEN'`, `IDX` | Status do curso |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.7. `Classroom` → tabela `classrooms`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `courseId` | `course_id` | `String` | `FK → courses(id)`, `ON DELETE CASCADE`, `IDX` | Curso pai |
| `code` | `code` | `String?` | `NULLABLE` | Código da turma (ex: `LIBRAS-2026.1-NOTURNO`) |
| `maxCapacity` | `max_capacity` | `Int` | `NOT NULL` | Limite de matrículas `ACTIVE`; excedentes vão para `WAITLIST` |
| `startDate` | `start_date` | `DateTime` | `NOT NULL` | Início da turma |
| `endDate` | `end_date` | `DateTime` | `NOT NULL` | Término da turma |
| `enrollmentStartDate` | `enrollment_start_date` | `DateTime?` | `NULLABLE` | Abertura das inscrições |
| `enrollmentEndDate` | `enrollment_end_date` | `DateTime?` | `NULLABLE` | Encerramento das inscrições |
| `cancellationDeadline` | `cancellation_deadline` | `DateTime?` | `NULLABLE` | Prazo para cancelamento pelo próprio aluno |
| `minGrade` | `min_grade` | `Float` | `DEFAULT 7.0` | Média mínima exigida no encerramento |
| `status` | `status` | `CourseStatus` | `DEFAULT 'OPEN'`, `IDX` | `OPEN` → `IN_PROGRESS` (1ª chamada) → `FINISHED` |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.8. `Enrollment` → tabela `enrollments`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `classroomId` | `classroom_id` | `String` | `FK → classrooms(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `studentId` | `student_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `status` | `status` | `EnrollmentStatus` | `DEFAULT 'ACTIVE'`, `IDX` | `ACTIVE`, `WAITLIST`, `CANCELLED`, `COMPLETED`, `FAILED` |
| `waitlistPosition` | `waitlist_position` | `Int?` | `NULLABLE`, `IDX` | Posição FIFO (`1, 2, 3...`) apenas quando `WAITLIST` |
| `attendancePercentage` | `attendance_percentage` | `Float?` | `NULLABLE` | Persistida no fechamento da turma |
| `gradeA1` | `grade_a1` | `Float?` | `NULLABLE` | Avaliação A1 (`0` a `10`) |
| `gradeA2` | `grade_a2` | `Float?` | `NULLABLE` | Avaliação A2 (`0` a `10`) |
| `gradeA3` | `grade_a3` | `Float?` | `NULLABLE` | Avaliação A3 (`0` a `10`) |
| `finalGrade` | `final_grade` | `Float?` | `NULLABLE` | Média calculada no lançamento de notas/fechamento |
| `enrolledAt` | `enrolled_at` | `DateTime` | `DEFAULT now()` | Data de inscrição/reentrada |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

**Constraint composta:** `@@unique([classroomId, studentId])` (`classroom_id`, `student_id`).

---

### 5.9. `Attendance` → tabela `attendances`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `classroomId` | `classroom_id` | `String` | `FK → classrooms(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `studentId` | `student_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `classDate` | `class_date` | `DateTime` | `NOT NULL`, `IDX` | Data da aula |
| `isPresent` | `is_present` | `Boolean` | `DEFAULT false` | Presença (`true`) ou falta (`false`) |
| `notes` | `notes` | `String?` | `NULLABLE` | Justificativa / observação |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

**Constraint composta:** `@@unique([classroomId, studentId, classDate])` (`classroom_id`, `student_id`, `class_date`).

---

### 5.10. `Certificate` → tabela `certificates`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `userId` | `user_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | Beneficiário/titular do documento |
| `type` | `type` | `DocType` | `NOT NULL`, `IDX` | `DONATION_DECLARATION` ou `COURSE_CERTIFICATE` |
| `authHash` | `auth_hash` | `String` | `UNIQUE`, `UUID`, `IDX` | Código consultado em `GET /api/public/validar/:code` |
| `validationUrl` | `validation_url` | `String` | `NOT NULL` | `${FRONTEND_URL}/validar?code=${authHash}` |
| `title` | `title` | `String` | `NOT NULL` | Título do comprovante/diploma |
| `description` | `description` | `String?` | `NULLABLE` | Descrição adicional |
| `hours` | `hours` | `Float?` | `NULLABLE` | Horas reais do comprovante (aceita `0`, `0.5`, etc.; igual a `donations.hours_earned` em doações) |
| `metadata` | `metadata` | `Json?` | `NULLABLE` | Detalhes de itens, notas, frequência, validador |
| `issuedAt` | `issued_at` | `DateTime` | `DEFAULT now()` | Data de emissão |
| `donationId` | `donation_id` | `String?` | `UNIQUE`, `FK → donations(id)`, `ON DELETE SET NULL` | Vínculo 1:1 opcional com doação homologada |
| `enrollmentId` | `enrollment_id` | `String?` | `UNIQUE`, `FK → enrollments(id)`, `ON DELETE SET NULL` | Vínculo 1:1 opcional com matrícula concluída |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |
| `updatedAt` | `updated_at` | `DateTime` | `@updatedAt` | — |

---

### 5.11. `RefreshToken` → tabela `refresh_tokens`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `token` | `token` | `String` | `UNIQUE`, `NOT NULL`, `IDX` | Token de renovação JWT |
| `userId` | `user_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `expiresAt` | `expires_at` | `DateTime` | `NOT NULL` | Expiração (`7d`) |
| `revoked` | `revoked` | `Boolean` | `DEFAULT false` | Invalidado em logout/rotação |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |

---

### 5.12. `PasswordResetToken` → tabela `password_reset_tokens`

| Campo Prisma | Coluna SQL | Tipo | Restrições / Default | Notas |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `id` | `String` | `PK`, `UUID` | — |
| `token` | `token` | `String` | `UNIQUE`, `NOT NULL`, `IDX` | Token temporário de recuperação |
| `userId` | `user_id` | `String` | `FK → users(id)`, `ON DELETE CASCADE`, `IDX` | — |
| `expiresAt` | `expires_at` | `DateTime` | `NOT NULL` | Validade de 1 hora |
| `usedAt` | `used_at` | `DateTime?` | `NULLABLE` | Preenchido atomicamente ao redefinir senha |
| `createdAt` | `created_at` | `DateTime` | `DEFAULT now()` | — |

---

## 6. Regras de Negócio e Fluxos Críticos Ligados ao Schema

1. **Cálculo e Homologação de Doações (`ValidateDonationUseCase` + `donationHours.ts`):**
   - Ao aprovar (`DonationStatus.APPROVED`), a transação executa `SELECT ... FOR UPDATE OF u, d` para serializar homologações concorrentes do mesmo doador.
   - Se `user.role === 'ALUNO'` e `!user.isActive`, lança erro `400` (`RN05`).
   - Se `user.role !== 'ALUNO'` (`CIVIL`, `PROFESSOR`, `EMPRESARIO`, `COPER`), força `hoursEarned = 0` e `certificates.hours = 0`.
   - Se `user.role === 'ALUNO'` com campanha vinculada:
     $$\text{horas} = \min\!\big((\textstyle\sum \text{items.quantity}) \times \text{campaign.hoursPerUnit},\ \text{campaign.hoursLimit}\big)$$
   - O **mesmo valor** é salvo em `donations.hours_earned` e `certificates.hours`.
   - `users.total_hours_earned` é incrementado para consulta, mas **nunca entra no cálculo** da doação atual (tampouco `users.semester_hours_limit`).
   - A COPER emite o comprovante; o lançamento das horas no sistema acadêmico da faculdade é responsabilidade do aluno.

2. **Doações Avulsas / Anônimas sem Login (`POST /api/public/doacoes/anonima`):**
   - Como `donations.user_id` é `NOT NULL`, doações públicas criam/reutilizam um usuário técnico (`cpf = 'COMUNIDADE_SEM_LOGIN'`, `email = 'doacoes-sem-login@coper.invalid'`, `role = 'CIVIL'`, `is_active = false`).
   - Os dados reais da pessoa que entregou vão em `donations.donor_name` e `donations.donor_cpf`.
   - O `auth_hash` fica em `donations.auth_hash` antes da aprovação e também em `certificates.auth_hash` após a aprovação (`ValidateCertificateUseCase` consulta ambas as tabelas case-insensitive).

3. **Fila de Espera FIFO (`EnrollmentService`):**
   - `enrollments` garante no máximo 1 registro por `(classroom_id, student_id)`.
   - Quando `count(ACTIVE) >= classrooms.max_capacity`, novas inscrições entram como `WAITLIST` com `waitlist_position = max + 1`.
   - No cancelamento de uma inscrição `ACTIVE` dentro da transação, o registro com menor `waitlist_position` é promovido para `ACTIVE` (`waitlist_position = null`) e todos os seguintes têm `waitlist_position` decrementado em `1`.

4. **Encerramento de Turma (`CloseClassroomUseCase`):**
   - Conta aulas distintas em `attendances` por `class_date`.
   - Aprova apenas alunos `ACTIVE` com `frequencia >= course.min_attendance_pct` e `final_grade >= classroom.min_grade` (quando há notas lançadas), mudando `enrollments.status` para `COMPLETED` e criando 1 registro `COURSE_CERTIFICATE` em `certificates`. Caso contrário, marca `FAILED`.

5. **Retenção LGPD (`retentionCleanup.ts`):**
   - Cutoff de **2 anos** sobre `donations.created_at`.
   - Doações antigas **sem** certificado são removidas (`donation_items` cai em cascata).
   - Doações antigas **com** certificado têm dados pessoais mascarados (`donor_name`, `donor_cpf`, `evidence_url`, `observation`), mantendo `certificates` e agregações íntegros.

---

## 7. Histórico de Migrations Aplicadas (`backend/prisma/migrations/`)

| Ordem | Pasta da Migration | Resumo das Mudanças |
| :---: | :--- | :--- |
| 1 | `20261023034305_init` | Schema inicial (`users`, `donations`, `donation_items`, `campaigns`, `priority_items`, `courses`, `classrooms`, `enrollments`, `attendances`, `certificates`, tokens e enums). |
| 2 | `20261119000001_extend_schema` | Extensões iniciais de schema para doações e entidades associadas. |
| 3 | `20261119000002_academic_module` | Ajustes do módulo acadêmico (avaliações A1/A2/A3, janelas de inscrição e desistência). |
| 4 | `20261119000003_campaign_start_date_required` | Backfill de `campaigns.start_date` nulo e obrigatoriedade `NOT NULL DEFAULT CURRENT_TIMESTAMP`. |
| 5 | `20261202000001_campaign_donation_rule` | Adição de `campaigns.donation_unit` (`TEXT NOT NULL DEFAULT 'unidades'`) e `campaigns.hours_per_unit` (`DOUBLE PRECISION NOT NULL DEFAULT 1`). |

---

## 8. Armadilhas Comuns ao Gerar Código com IA neste Banco

- **Nomes de tabela no SQL bruto (`$queryRaw`):** sempre use os nomes reais mapeados (`users`, `donations`, `donation_items`, `campaigns`, `priority_items`, `courses`, `classrooms`, `enrollments`, `attendances`, `certificates`, `refresh_tokens`, `password_reset_tokens`) e colunas em `snake_case` — **nunca** `User`, `Donation` ou `hoursEarned` em SQL puro.
- **Não confiar em `campaigns.status` isoladamente:** uma campanha criada no passado com `end_date` vencida pode ainda ter `status = 'ACTIVE'` na coluna; sempre aplique `computeCampaignStatus(campaign.startDate, campaign.endDate, campaign.status)`.
- **Quantidades e horas decimais:** `donation_items.quantity`, `donations.hours_earned`, `certificates.hours` e `campaigns.hours_per_unit` são `Float` (`DOUBLE PRECISION`) — nunca use `parseInt` ou `Int` ao ler/gravar pesos ou horas (ex: `0.5 kg` → `0.5 h`).
- **Download e validação por `authHash`:** em consultas públicas ou geração de PDF de doações, o código pode corresponder tanto a `certificates.auth_hash` quanto a `donations.auth_hash` (e a busca aceita case-insensitive com `.trim()`).
- **Datas de calendário (`start_date`, `end_date`, `cancellation_deadline`, `class_date`):** são armazenadas em UTC (`DateTime`); datas finais informadas como `YYYY-MM-DD` usam fim do dia (`23:59:59.999Z`) e formatações de data pura no frontend usam `{ timeZone: 'UTC' }` para não recuar 1 dia em `America/Sao_Paulo`.
