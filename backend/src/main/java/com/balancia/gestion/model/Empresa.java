package com.balancia.gestion.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "empresas")
public class Empresa {

    @Id
    @Column(length = 11)
    private String ruc;

    @Column(name = "nombre", nullable = false)
    private String name;

    @Column(name = "regimen", nullable = false)
    private String regime;

    @Column(name = "estado", nullable = false)
    private String status;

    @Column(name = "responsable", nullable = false)
    private String operator;

    @Column(name = "proximo_vencimiento", nullable = false)
    private String due;

    @Column(name = "observaciones", nullable = false)
    private int observations;

    protected Empresa() {
    }

    public Empresa(String ruc, String name, String regime, String status, String operator, String due, int observations) {
        this.ruc = ruc;
        this.name = name;
        this.regime = regime;
        this.status = status;
        this.operator = operator;
        this.due = due;
        this.observations = observations;
    }

    public String getRuc() {
        return ruc;
    }

    public String getName() {
        return name;
    }

    public String getRegime() {
        return regime;
    }

    public String getStatus() {
        return status;
    }

    public String getOperator() {
        return operator;
    }

    public String getDue() {
        return due;
    }

    public int getObservations() {
        return observations;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public void setOperator(String operator) {
        this.operator = operator;
    }
}
