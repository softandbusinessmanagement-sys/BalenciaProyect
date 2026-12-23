package com.balancia.gestion.repository;

import com.balancia.gestion.model.Solicitud;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SolicitudRepository extends JpaRepository<Solicitud, Long> {

    List<Solicitud> findAllByCompanyRucInOrderByCreatedAtDesc(Collection<String> companyRucs);
}
