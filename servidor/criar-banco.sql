-- Usado pelo instalar.sh, uma vez por ambiente. O ensaio das cópias usa o mesmo nome com _ensaio.
CREATE ROLE :"dono" LOGIN PASSWORD :'senha_dono';
CREATE ROLE :"app" LOGIN PASSWORD :'senha_app';
CREATE DATABASE :"banco" OWNER :"dono" TEMPLATE template0 ENCODING 'UTF8' LOCALE 'C.UTF-8';
REVOKE ALL ON DATABASE :"banco" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"banco" TO :"app";
CREATE DATABASE :"ensaio" OWNER :"dono" TEMPLATE template0 ENCODING 'UTF8' LOCALE 'C.UTF-8';
REVOKE ALL ON DATABASE :"ensaio" FROM PUBLIC;
