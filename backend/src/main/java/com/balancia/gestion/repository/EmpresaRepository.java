package com.balancia.gestion.repository;

import com.balancia.gestion.model.Empresa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface EmpresaRepository extends JpaRepository<Empresa, String> {

    List<Empresa> findAllByOrderByRucAsc();

    List<Empresa> findAllByRucInOrderByRucAsc(Collection<String> rucs);
}
