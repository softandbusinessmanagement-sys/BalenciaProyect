package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
    name = "usuarios_empresas",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_usuarios_empresas_usuario_empresa",
        columnNames = {"usuario_id", "empresa_ruc"}
    )
)
public class UserCompanyAccess {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long userId;

    @Column(name = "empresa_ruc", nullable = false, length = 11)
    private String companyRuc;

    protected UserCompanyAccess() {
    }

    public UserCompanyAccess(Long userId, String companyRuc) {
        this.userId = userId;
        this.companyRuc = companyRuc;
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public String getCompanyRuc() {
        return companyRuc;
    }
}
