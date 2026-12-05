-- NULL means the juror cleared this criterion. Zero is still a score.
alter table anavi.puntajes alter column puntos drop not null;
