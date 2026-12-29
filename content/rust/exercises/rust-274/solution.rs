fn es_del_programa(desde: u32, cuantas: u32, limite: u32) -> bool {
    cuantas <= limite && desde <= limite - cuantas
}