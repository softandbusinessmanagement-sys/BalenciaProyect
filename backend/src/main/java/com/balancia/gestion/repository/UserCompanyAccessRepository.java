package com.balancia.gestion.repository;

import com.balancia.gestion.model.UserCompanyAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface UserCompanyAccessRepository extends JpaRepository<UserCompanyAccess, Long> {

    @Query(value = """
        SELECT access.empresa_ruc
        FROM usuarios_empresas access
        JOIN usuarios account ON account.id = access.usuario_id
        WHERE LOWER(account.username) = LOWER(:username)
        ORDER BY access.empresa_ruc
        """, nativeQuery = true)
    List<String> findCompanyRucsByUsername(@Param("username") String username);
}
