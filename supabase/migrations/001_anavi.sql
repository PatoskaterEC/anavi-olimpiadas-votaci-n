create schema anavi;
revoke all on schema anavi from public, anon, authenticated;

create table anavi.ediciones (
  id text primary key,
  revision integer not null default 0
);

create table anavi.jornadas (
  edicion text references anavi.ediciones,
  id text,
  nombre text not null,
  bloqueada_en timestamptz,
  validada_en timestamptz,
  primary key (edicion, id),
  check (validada_en is null or bloqueada_en is not null)
);

create table anavi.niveles (
  edicion text,
  jornada text,
  nivel integer check (nivel > 0),
  primary key (edicion, jornada, nivel),
  foreign key (edicion, jornada) references anavi.jornadas
);

create table anavi.delegaciones (
  edicion text,
  codigo text,
  jornada text not null,
  nivel integer not null,
  pais text not null,
  bandera text not null,
  curso text not null,
  orden integer not null,
  primary key (edicion, codigo),
  unique (edicion, codigo, jornada, nivel),
  foreign key (edicion, jornada, nivel) references anavi.niveles
);

create table anavi.certamenes (
  edicion text references anavi.ediciones,
  id text,
  nombre text not null,
  nombre_corto text not null,
  bloque text not null check (bloque in ('desfile', 'show')),
  ambito text not null check (ambito in ('nivel', 'jornada')),
  premio text not null,
  nota text,
  orden integer not null,
  primary key (edicion, id)
);

create table anavi.criterios (
  edicion text,
  certamen text,
  orden integer check (orden >= 0),
  nombre text not null,
  maximo integer not null check (maximo > 0),
  desempate integer check (desempate >= 0),
  primary key (edicion, certamen, orden),
  unique (edicion, certamen, desempate),
  foreign key (edicion, certamen) references anavi.certamenes
);

create table anavi.participaciones (
  edicion text,
  certamen text,
  codigo text,
  jornada text not null,
  nivel integer not null,
  orden integer not null,
  primary key (edicion, certamen, codigo),
  unique (edicion, certamen, codigo, jornada),
  unique (edicion, certamen, codigo, jornada, nivel),
  foreign key (edicion, certamen) references anavi.certamenes,
  foreign key (edicion, jornada, nivel) references anavi.niveles
);

create table anavi.participacion_delegaciones (
  edicion text,
  certamen text,
  participacion text not null,
  delegacion text,
  jornada text not null,
  nivel integer not null,
  orden integer not null,
  primary key (edicion, certamen, delegacion),
  foreign key (edicion, certamen, participacion, jornada, nivel)
    references anavi.participaciones (edicion, certamen, codigo, jornada, nivel),
  foreign key (edicion, delegacion, jornada, nivel) references anavi.delegaciones (edicion, codigo, jornada, nivel)
);

create table anavi.usuarios (
  id text primary key,
  nombre text not null check (char_length(nombre) between 1 and 120),
  rol text not null check (rol in ('admin', 'jurado')),
  clave_hash text,
  activo boolean not null default true,
  intentos integer not null default 0,
  bloqueado_hasta timestamptz
);

create table anavi.jurado_jornadas (
  edicion text,
  jornada text,
  jurado text references anavi.usuarios,
  orden integer not null,
  primary key (edicion, jornada, jurado),
  foreign key (edicion, jornada) references anavi.jornadas
);

create table anavi.sesiones (
  token_hash text primary key,
  usuario text not null references anavi.usuarios,
  vence_en timestamptz not null
);
create index on anavi.sesiones (usuario);

create table anavi.fichas (
  edicion text,
  certamen text,
  participacion text,
  jurado text,
  jornada text not null,
  guardada_en timestamptz not null,
  version integer not null,
  primary key (edicion, certamen, participacion, jurado),
  foreign key (edicion, certamen, participacion, jornada)
    references anavi.participaciones (edicion, certamen, codigo, jornada),
  foreign key (edicion, jornada, jurado) references anavi.jurado_jornadas
);

create table anavi.puntajes (
  edicion text,
  certamen text,
  participacion text,
  jurado text,
  criterio integer,
  puntos integer not null check (puntos >= 0),
  primary key (edicion, certamen, participacion, jurado, criterio),
  foreign key (edicion, certamen, participacion, jurado) references anavi.fichas,
  foreign key (edicion, certamen, criterio) references anavi.criterios
);

create table anavi.resoluciones_desempate (
  edicion text,
  jornada text,
  grupo text,
  certamen text not null,
  participacion text not null,
  motivo text not null check (char_length(motivo) between 1 and 160),
  decidida_por text not null references anavi.usuarios,
  decidida_en timestamptz not null,
  primary key (edicion, jornada, grupo),
  foreign key (edicion, certamen, participacion, jornada)
    references anavi.participaciones (edicion, certamen, codigo, jornada)
);

create table anavi.auditoria (
  edicion text references anavi.ediciones,
  id integer,
  jornada text,
  actor text not null references anavi.usuarios,
  fecha timestamptz not null,
  detalle text not null,
  primary key (edicion, id),
  foreign key (edicion, jornada) references anavi.jornadas
);
