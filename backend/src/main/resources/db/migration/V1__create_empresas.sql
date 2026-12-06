CREATE TABLE empresas (
    ruc VARCHAR(11) PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    regimen VARCHAR(80) NOT NULL,
    estado VARCHAR(40) NOT NULL,
    responsable VARCHAR(150) NOT NULL,
    proximo_vencimiento VARCHAR(30) NOT NULL,
    observaciones INTEGER NOT NULL CHECK (observaciones >= 0)
);

INSERT INTO empresas (ruc, nombre, regimen, estado, responsable, proximo_vencimiento, observaciones)
VALUES
    ('20123456789', 'Comercial Andes SAC', 'General', 'Al día', 'María Torres', '15 Dic', 2),
    ('20567891234', 'Servicios del Norte EIRL', 'MYPE', 'Pendiente', 'Carlos Ruiz', '18 Dic', 5),
    ('20678912345', 'Grupo Pacífico SRL', 'General', 'Al día', 'María Torres', '20 Dic', 1);
