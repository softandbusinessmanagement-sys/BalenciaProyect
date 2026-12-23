package com.balancia.gestion.config;

import com.balancia.gestion.api.AccountingWorkflowDtos.DeclarationResponse;
import com.balancia.gestion.api.AccountingWorkflowDtos.ImportResponse;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.Solicitud;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.model.UserCompanyAccess;
import com.balancia.gestion.repository.AccountingVoucherRepository;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.SolicitudRepository;
import com.balancia.gestion.repository.UserAccountRepository;
import com.balancia.gestion.repository.UserCompanyAccessRepository;
import com.balancia.gestion.service.AccountingWorkflowService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Component
@Order(20)
public class DemoSeedRunner implements ApplicationRunner {

    public static final String DEMO_ADMIN = "admin.demo";
    public static final String DEMO_OPERATOR = "operador.demo";
    public static final String DEMO_OPERATOR_SECONDARY = "operador.pacifico";
    public static final String DEMO_CLIENT = "cliente.andes";

    public static final List<Map<String, String>> DEMO_ACCOUNTS_SUMMARY = List.of(
        Map.of(
            "username", DEMO_ADMIN,
            "role", "ADMIN",
            "description", "Supervisa todo el estudio, aprueba declaraciones, audita y administra accesos"
        ),
        Map.of(
            "username", DEMO_OPERATOR,
            "role", "OPERATOR",
            "description", "Opera Comercial Andes SAC y Servicios del Norte EIRL (importa CSV, resuelve, prepara)"
        ),
        Map.of(
            "username", DEMO_OPERATOR_SECONDARY,
            "role", "OPERATOR",
            "description", "Opera únicamente Grupo Pacífico SRL (demuestra aislamiento entre operadores)"
        ),
        Map.of(
            "username", DEMO_CLIENT,
            "role", "CLIENT",
            "description", "Portal empresarial vinculado exclusivamente a Comercial Andes SAC"
        )
    );

    private static final String RUC_ANDES = "20123456789";
    private static final String RUC_NORTE = "20567891234";
    private static final String RUC_PACIFICO = "20678912345";
    private static final String RUC_MIRADOR = "20601239876";

    private final boolean demoEnabled;
    private final String demoPassword;
    private final EmpresaRepository empresaRepository;
    private final UserAccountRepository userAccountRepository;
    private final UserCompanyAccessRepository userCompanyAccessRepository;
    private final AccountingVoucherRepository voucherRepository;
    private final AuditEventRepository auditEventRepository;
    private final SolicitudRepository solicitudRepository;
    private final AccountingWorkflowService workflowService;
    private final PasswordEncoder passwordEncoder;

    public DemoSeedRunner(
        @Value("${balancia.demo.enabled:false}") boolean demoEnabled,
        @Value("${balancia.demo.password:}") String demoPassword,
        EmpresaRepository empresaRepository,
        UserAccountRepository userAccountRepository,
        UserCompanyAccessRepository userCompanyAccessRepository,
        AccountingVoucherRepository voucherRepository,
        AuditEventRepository auditEventRepository,
        SolicitudRepository solicitudRepository,
        AccountingWorkflowService workflowService,
        PasswordEncoder passwordEncoder
    ) {
        this.demoEnabled = demoEnabled;
        this.demoPassword = demoPassword;
        this.empresaRepository = empresaRepository;
        this.userAccountRepository = userAccountRepository;
        this.userCompanyAccessRepository = userCompanyAccessRepository;
        this.voucherRepository = voucherRepository;
        this.auditEventRepository = auditEventRepository;
        this.solicitudRepository = solicitudRepository;
        this.workflowService = workflowService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!demoEnabled) {
            return;
        }
        if (demoPassword == null || demoPassword.isBlank() || demoPassword.length() < 14) {
            throw new IllegalStateException(
                "BALANCIA_DEMO_MODE=true requires BALANCIA_DEMO_PASSWORD with at least 14 characters."
            );
        }

        ensureCompany(RUC_ANDES, "Comercial Andes SAC", "General", "Al día", DEMO_OPERATOR, "15 Ene", 1);
        ensureCompany(RUC_NORTE, "Servicios del Norte EIRL", "MYPE Tributario", "Pendiente", DEMO_OPERATOR, "18 Ene", 2);
        ensureCompany(RUC_PACIFICO, "Grupo Pacífico SRL", "General", "Al día", DEMO_OPERATOR_SECONDARY, "20 Ene", 0);
        ensureCompany(RUC_MIRADOR, "Inversiones Mirador Perú SAC", "Especial", "Sin asignar", "Por asignar", "22 Ene", 0);

        ensureAccount(DEMO_ADMIN, "ADMIN", null);
        UserAccount operatorMain = ensureAccount(DEMO_OPERATOR, "OPERATOR", null);
        UserAccount operatorSecondary = ensureAccount(DEMO_OPERATOR_SECONDARY, "OPERATOR", null);
        ensureAccount(DEMO_CLIENT, "CLIENT", RUC_ANDES);

        ensureAssignment(operatorMain, RUC_ANDES);
        ensureAssignment(operatorMain, RUC_NORTE);
        ensureAssignment(operatorSecondary, RUC_PACIFICO);

        if (voucherRepository.count() == 0) {
            seedSampleWorkflows();
        }
        seedSampleRequests();
    }

    private void seedSampleRequests() {
        if (solicitudRepository.count() > 0) {
            return;
        }
        solicitudRepository.save(new Solicitud(
            RUC_ANDES,
            "Duda sobre el crédito fiscal de la factura F001-234",
            "Buen día, necesito confirmar si la factura F001-234 puede usarse como crédito fiscal en el período actual.",
            "ABIERTA",
            DEMO_CLIENT
        ));
        Solicitud answered = new Solicitud(
            RUC_NORTE,
            "Copia de la constancia de presentación de diciembre",
            "Solicito copia de la constancia del PDT 621 presentado en diciembre.",
            "ABIERTA",
            DEMO_OPERATOR
        );
        answered.respond(
            "La constancia está registrada en el expediente de la declaración de diciembre y disponible en el portal empresarial.",
            "RESUELTA",
            DEMO_ADMIN
        );
        solicitudRepository.save(answered);
    }

    private void ensureCompany(
        String ruc,
        String name,
        String regime,
        String status,
        String operator,
        String due,
        int observations
    ) {
        if (!empresaRepository.existsById(ruc)) {
            empresaRepository.save(new Empresa(ruc, name, regime, status, operator, due, observations));
            auditEventRepository.save(new AuditEvent(
                "sistema.demo", ruc, "EMPRESA", ruc, "DEMO_EMPRESA_INICIALIZADA",
                null, "nombre=" + name + ";regimen=" + regime
            ));
        }
    }

    private UserAccount ensureAccount(String username, String role, String clientCompanyRuc) {
        return userAccountRepository.findByUsernameIgnoreCase(username)
            .orElseGet(() -> {
                UserAccount created = userAccountRepository.save(new UserAccount(
                    username,
                    passwordEncoder.encode(demoPassword),
                    role,
                    true,
                    clientCompanyRuc
                ));
                auditEventRepository.save(new AuditEvent(
                    "sistema.demo",
                    clientCompanyRuc,
                    "USUARIO",
                    username,
                    "DEMO_CUENTA_PROVISIONADA",
                    null,
                    "rol=" + role + (clientCompanyRuc != null ? ";empresa=" + clientCompanyRuc : "")
                ));
                return created;
            });
    }

    private void ensureAssignment(UserAccount operator, String companyRuc) {
        List<String> existing = userCompanyAccessRepository.findCompanyRucsByUsername(operator.getUsername());
        if (!existing.contains(companyRuc)) {
            userCompanyAccessRepository.save(new UserCompanyAccess(operator.getId(), companyRuc));
            auditEventRepository.save(new AuditEvent(
                DEMO_ADMIN,
                companyRuc,
                "ASIGNACION",
                operator.getUsername() + "->" + companyRuc,
                "EMPRESA_ASIGNADA_OPERADOR",
                null,
                "operador=" + operator.getUsername() + ";empresa=" + companyRuc
            ));
        }
    }

    private void seedSampleWorkflows() {
        Authentication operatorAuth = auth(DEMO_OPERATOR, "ROLE_OPERATOR");
        Authentication operatorPacificoAuth = auth(DEMO_OPERATOR_SECONDARY, "ROLE_OPERATOR");
        Authentication adminAuth = auth(DEMO_ADMIN, "ROLE_ADMIN");

        String andesCsv = String.join("\n",
            "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id",
            "VENTA,2026-12,20512398741,FACTURA,E001,000891,2026-12-04,PEN,7000.00,1260.00,8260.00,sire-rvie-891",
            "COMPRA,2026-12,20100070970,FACTURA,F001,004512,2026-12-05,PEN,3000.00,540.00,3540.00,sire-rce-4512",
            "COMPRA,2026-12,20498765432,FACTURA,F002,001190,2026-12-06,PEN,1000.00,180.00,1195.00,sire-rce-1190",
            "COMPRA,2026-12,20555111222,FACTURA,F001,003990,2026-11-28,PEN,850.00,153.00,1003.00,sire-rce-3990"
        ) + "\n";

        ImportResponse andesImport = workflowService.importCsv(
            RUC_ANDES,
            new InMemoryCsvFile("sire-andes-2026-12.csv", andesCsv),
            operatorAuth
        );

        andesImport.vouchers().stream()
            .filter(voucher -> "003990".equals(voucher.documentNumber()) && !voucher.findings().isEmpty())
            .findFirst()
            .ifPresent(voucher -> workflowService.resolveFinding(
                voucher.id(),
                voucher.findings().getFirst().id(),
                "JUSTIFICADO",
                "Factura de noviembre recibida y anotada dentro del plazo legal de 12 meses para crédito fiscal.",
                "sustento-cargo-recepcion-2026-12-01.pdf",
                operatorAuth
            ));

        String norteCsv = String.join("\n",
            "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id",
            "VENTA,2026-12,20609988776,FACTURA,F001,000510,2026-12-02,USD,1500.00,270.00,1770.00,norte-vta-510",
            "COMPRA,2026-12,204589123,FACTURA,F010,000231,2026-12-03,PEN,600.00,108.00,708.00,norte-cmp-231"
        ) + "\n";
        workflowService.importCsv(
            RUC_NORTE,
            new InMemoryCsvFile("compras-ventas-norte-2026-12.csv", norteCsv),
            operatorAuth
        );

        String pacificoCsv = String.join("\n",
            "operation_type,period,counterparty_ruc,document_type,series,document_number,issue_date,currency,subtotal,tax,total,origin_id",
            "VENTA,2026-12,20100128218,FACTURA,E001,001204,2026-12-05,PEN,4200.00,756.00,4956.00,pac-vta-1204"
        ) + "\n";
        workflowService.importCsv(
            RUC_PACIFICO,
            new InMemoryCsvFile("rvie-pacifico-2026-12.csv", pacificoCsv),
            operatorPacificoAuth
        );

        // 1. Declaración de Noviembre ya PRESENTADA (visible también en el portal del cliente)
        DeclarationResponse novDeclaration = workflowService.createDeclaration(
            RUC_ANDES,
            "2026-11",
            "IGV_RENTA_MENSUAL",
            Map.of(
                "formulario", "PDT-621",
                "ventasGravadas", "18500.00",
                "igvVentas", "3330.00",
                "comprasGravadas", "11200.00",
                "igvCompras", "2016.00",
                "igvPorPagar", "1314.00",
                "pagoCuentaRenta", "277.50",
                "moneda", "PEN"
            ),
            operatorAuth
        );
        workflowService.submitForApproval(novDeclaration.id(), operatorAuth);
        workflowService.decideApproval(
            novDeclaration.id(),
            "APROBAR",
            "Cruce con RVIE/RCE conforme; importes cuadrados sin observaciones abiertas.",
            adminAuth
        );
        workflowService.recordPresentation(
            novDeclaration.id(),
            "SUNAT-ORD-20261214-88412",
            "PRESENTADA",
            LocalDate.of(2026, 12, 14),
            "constancia-pdt621-202611-andes.pdf",
            adminAuth
        );

        // 2. Declaración de Diciembre con historial v1 (devuelta) -> v2 (PENDIENTE_APROBACION lista para aprobar en vivo)
        DeclarationResponse decAndes = workflowService.createDeclaration(
            RUC_ANDES,
            "2026-12",
            "IGV_RENTA_MENSUAL",
            Map.of(
                "formulario", "PDT-621",
                "ventasGravadas", "7000.00",
                "igvVentas", "1260.00",
                "comprasGravadas", "4850.00",
                "igvCompras", "873.00",
                "igvPorPagar", "387.00",
                "notaOperador", "Versión preliminar antes de verificar recargo en F002-001190"
            ),
            operatorAuth
        );
        workflowService.submitForApproval(decAndes.id(), operatorAuth);
        workflowService.decideApproval(
            decAndes.id(),
            "DEVOLVER",
            "Verificar recargo al consumo de S/ 15.00 en factura F002-001190 antes de autorizar.",
            adminAuth
        );
        workflowService.createDeclarationVersion(
            decAndes.id(),
            Map.of(
                "formulario", "PDT-621",
                "ventasGravadas", "7000.00",
                "igvVentas", "1260.00",
                "comprasGravadas", "3850.00",
                "igvCompras", "693.00",
                "igvPorPagar", "567.00",
                "notaOperador", "Versión 2 ajustada separando concepto no gravado; lista para aprobación final."
            ),
            operatorAuth
        );
        workflowService.submitForApproval(decAndes.id(), operatorAuth);

        // 3. Declaración en BORRADOR en Servicios del Norte EIRL para editar/enviar en vivo
        workflowService.createDeclaration(
            RUC_NORTE,
            "2026-12",
            "IGV_RENTA_MENSUAL",
            Map.of(
                "formulario", "PDT-621",
                "ventasGravadasPEN", "5628.60",
                "comprasObservadas", "1",
                "estadoRevision", "Pendiente de subsanar RUC de proveedor en F010-000231"
            ),
            operatorAuth
        );
    }

    private static Authentication auth(String username, String role) {
        return new UsernamePasswordAuthenticationToken(
            username,
            "N/A",
            List.of(new SimpleGrantedAuthority(role))
        );
    }

    private static final class InMemoryCsvFile implements MultipartFile {

        private final String filename;
        private final byte[] bytes;

        private InMemoryCsvFile(String filename, String content) {
            this.filename = filename;
            this.bytes = content.getBytes(StandardCharsets.UTF_8);
        }

        @Override
        public String getName() {
            return "archivo";
        }

        @Override
        public String getOriginalFilename() {
            return filename;
        }

        @Override
        public String getContentType() {
            return "text/csv";
        }

        @Override
        public boolean isEmpty() {
            return bytes.length == 0;
        }

        @Override
        public long getSize() {
            return bytes.length;
        }

        @Override
        public byte[] getBytes() {
            return bytes.clone();
        }

        @Override
        public InputStream getInputStream() {
            return new ByteArrayInputStream(bytes);
        }

        @Override
        public void transferTo(File dest) throws java.io.IOException {
            Files.write(dest.toPath(), bytes);
        }
    }
}
