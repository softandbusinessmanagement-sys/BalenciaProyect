package com.balancia.gestion.service;

import com.balancia.gestion.api.AdminStudioDtos.CompanyAdminResponse;
import com.balancia.gestion.api.AdminStudioDtos.CreateCompanyRequest;
import com.balancia.gestion.api.AdminStudioDtos.CreateUserRequest;
import com.balancia.gestion.api.AdminStudioDtos.UserSummaryResponse;
import com.balancia.gestion.model.AuditEvent;
import com.balancia.gestion.model.Empresa;
import com.balancia.gestion.model.UserAccount;
import com.balancia.gestion.model.UserCompanyAccess;
import com.balancia.gestion.repository.AuditEventRepository;
import com.balancia.gestion.repository.EmpresaRepository;
import com.balancia.gestion.repository.UserAccountRepository;
import com.balancia.gestion.repository.UserCompanyAccessRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminStudioService {

    private final EmpresaRepository empresaRepository;
    private final UserAccountRepository userAccountRepository;
    private final UserCompanyAccessRepository accessRepository;
    private final AuditEventRepository auditEventRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminStudioService(
        EmpresaRepository empresaRepository,
        UserAccountRepository userAccountRepository,
        UserCompanyAccessRepository accessRepository,
        AuditEventRepository auditEventRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.empresaRepository = empresaRepository;
        this.userAccountRepository = userAccountRepository;
        this.accessRepository = accessRepository;
        this.auditEventRepository = auditEventRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public CompanyAdminResponse createCompany(CreateCompanyRequest request, Authentication actor) {
        String ruc = request.ruc().trim();
        if (empresaRepository.existsById(ruc)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Ya existe una empresa registrada con el RUC " + ruc + "."
            );
        }
        String name = request.name().trim();
        String regime = request.regime().trim();
        String due = (request.due() == null || request.due().isBlank())
            ? defaultDueByLastDigit(ruc)
            : request.due().trim();

        Empresa created = empresaRepository.save(new Empresa(
            ruc, name, regime, "Al día", "Por asignar", due, 0
        ));
        auditEventRepository.save(new AuditEvent(
            actor.getName(),
            ruc,
            "EMPRESA",
            ruc,
            "EMPRESA_REGISTRADA",
            null,
            "nombre=" + name + ";regimen=" + regime + ";vencimiento=" + due
        ));
        return new CompanyAdminResponse(
            created.getRuc(), created.getName(), created.getRegime(),
            created.getStatus(), created.getOperator(), created.getDue(), created.getObservations()
        );
    }

    @Transactional(readOnly = true)
    public List<UserSummaryResponse> listUsers() {
        List<UserAccount> users = userAccountRepository.findAllByOrderByUsernameAsc();
        Map<Long, List<String>> assignmentsByUser = accessRepository.findAll().stream()
            .collect(Collectors.groupingBy(
                UserCompanyAccess::getUserId,
                Collectors.mapping(UserCompanyAccess::getCompanyRuc, Collectors.toList())
            ));

        return users.stream()
            .map(user -> toUserSummary(user, assignmentsByUser.getOrDefault(user.getId(), List.of())))
            .toList();
    }

    @Transactional
    public UserSummaryResponse createUser(CreateUserRequest request, Authentication actor) {
        String normalizedUsername = request.username().trim().toLowerCase(Locale.ROOT);
        if (userAccountRepository.findByUsernameIgnoreCase(normalizedUsername).isPresent()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "El nombre de usuario '" + normalizedUsername + "' ya está registrado."
            );
        }
        String role = request.role().trim().toUpperCase(Locale.ROOT);
        String clientRuc = request.clientCompanyRuc() == null || request.clientCompanyRuc().isBlank()
            ? null
            : request.clientCompanyRuc().trim();

        if ("CLIENT".equals(role)) {
            if (clientRuc == null || !clientRuc.matches("\\d{11}")) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Una cuenta CLIENT debe vincularse exactamente a un RUC de empresa válido (RN-007)."
                );
            }
            if (!empresaRepository.existsById(clientRuc)) {
                throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "La empresa indicada para la cuenta CLIENT no existe."
                );
            }
        } else if (clientRuc != null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Solo las cuentas con rol CLIENT llevan empresa vinculada directa."
            );
        }

        UserAccount created = userAccountRepository.save(new UserAccount(
            normalizedUsername,
            passwordEncoder.encode(request.password()),
            role,
            true,
            clientRuc
        ));
        auditEventRepository.save(new AuditEvent(
            actor.getName(),
            clientRuc,
            "USUARIO",
            normalizedUsername,
            "USUARIO_CREADO",
            null,
            "rol=" + role + ";activo=true" + (clientRuc != null ? ";empresa=" + clientRuc : "")
        ));
        return toUserSummary(created, List.of());
    }

    @Transactional
    public UserSummaryResponse updateUserStatus(Long userId, boolean enabled, Authentication actor) {
        UserAccount user = userAccountRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
        if (!enabled && user.getUsername().equalsIgnoreCase(actor.getName())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "No puede desactivar su propia cuenta de administrador activa."
            );
        }
        boolean previous = user.isEnabled();
        user.setEnabled(enabled);
        userAccountRepository.save(user);
        auditEventRepository.save(new AuditEvent(
            actor.getName(),
            user.getClientCompanyRuc(),
            "USUARIO",
            user.getUsername(),
            enabled ? "USUARIO_REACTIVADO" : "USUARIO_DESACTIVADO",
            "activo=" + previous,
            "activo=" + enabled
        ));
        List<String> assigned = accessRepository.findAllByUserIdOrderByCompanyRucAsc(user.getId()).stream()
            .map(UserCompanyAccess::getCompanyRuc)
            .toList();
        return toUserSummary(user, assigned);
    }

    @Transactional
    public UserSummaryResponse assignOperatorToCompany(Long userId, String companyRuc, Authentication actor) {
        UserAccount operator = requireOperator(userId);
        Empresa company = empresaRepository.findById(companyRuc)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa no encontrada."));

        if (accessRepository.findByUserIdAndCompanyRuc(operator.getId(), companyRuc).isEmpty()) {
            String previousOperator = company.getOperator();
            accessRepository.save(new UserCompanyAccess(operator.getId(), companyRuc));
            refreshCompanyOperatorLabel(company);
            auditEventRepository.save(new AuditEvent(
                actor.getName(),
                companyRuc,
                "ASIGNACION",
                operator.getUsername() + "->" + companyRuc,
                "EMPRESA_ASIGNADA_OPERADOR",
                "responsable=" + previousOperator,
                "operador=" + operator.getUsername() + ";responsable=" + company.getOperator()
            ));
        }
        List<String> assigned = accessRepository.findAllByUserIdOrderByCompanyRucAsc(operator.getId()).stream()
            .map(UserCompanyAccess::getCompanyRuc)
            .toList();
        return toUserSummary(operator, assigned);
    }

    @Transactional
    public UserSummaryResponse unassignOperatorFromCompany(Long userId, String companyRuc, Authentication actor) {
        UserAccount operator = requireOperator(userId);
        Empresa company = empresaRepository.findById(companyRuc)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa no encontrada."));

        accessRepository.findByUserIdAndCompanyRuc(operator.getId(), companyRuc).ifPresent(access -> {
            String previousOperator = company.getOperator();
            accessRepository.delete(access);
            accessRepository.flush();
            refreshCompanyOperatorLabel(company);
            auditEventRepository.save(new AuditEvent(
                actor.getName(),
                companyRuc,
                "ASIGNACION",
                operator.getUsername() + "->" + companyRuc,
                "EMPRESA_DESASIGNADA_OPERADOR",
                "operador=" + operator.getUsername() + ";responsable=" + previousOperator,
                "responsable=" + company.getOperator()
            ));
        });

        List<String> assigned = accessRepository.findAllByUserIdOrderByCompanyRucAsc(operator.getId()).stream()
            .map(UserCompanyAccess::getCompanyRuc)
            .toList();
        return toUserSummary(operator, assigned);
    }

    private UserAccount requireOperator(Long userId) {
        UserAccount account = userAccountRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
        if (!"OPERATOR".equals(account.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Solo las cuentas con rol OPERATOR reciben asignaciones de empresas (RN-002)."
            );
        }
        return account;
    }

    private void refreshCompanyOperatorLabel(Empresa company) {
        List<Long> userIds = accessRepository.findAllByCompanyRucOrderByIdAsc(company.getRuc()).stream()
            .map(UserCompanyAccess::getUserId)
            .toList();
        if (userIds.isEmpty()) {
            company.setOperator("Por asignar");
        } else {
            String names = userAccountRepository.findAllById(userIds).stream()
                .map(UserAccount::getUsername)
                .sorted()
                .collect(Collectors.joining(", "));
            company.setOperator(names.length() <= 150 ? names : names.substring(0, 147) + "...");
            if ("Sin asignar".equalsIgnoreCase(company.getStatus())) {
                company.setStatus("Al día");
            }
        }
        empresaRepository.save(company);
    }

    private static UserSummaryResponse toUserSummary(UserAccount user, List<String> operatorCompanies) {
        List<String> companies = "CLIENT".equals(user.getRole()) && user.getClientCompanyRuc() != null
            ? List.of(user.getClientCompanyRuc())
            : operatorCompanies.stream().sorted().toList();
        return new UserSummaryResponse(
            user.getId(),
            user.getUsername(),
            user.getRole(),
            user.isEnabled(),
            user.getClientCompanyRuc(),
            companies
        );
    }

    private static String defaultDueByLastDigit(String ruc) {
        char last = ruc.charAt(ruc.length() - 1);
        int day = 14 + ((last - '0') % 9);
        return day + " Ene";
    }
}
