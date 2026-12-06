package com.balancia.gestion.repository;

import com.balancia.gestion.model.ValidationRun;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ValidationRunRepository extends JpaRepository<ValidationRun, Long> {
}
