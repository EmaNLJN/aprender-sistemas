fn minutos_ocupados(reuniones: &[(u32, u32)]) -> u32 {
    let mut en_orden = reuniones.to_vec();
    en_orden.sort();
    let mut ocupados = 0;
    let mut hasta = 0;
    for (empieza, termina) in en_orden {
        let desde = empieza.max(hasta);
        if termina > desde {
            ocupados += termina - desde;
            hasta = termina;
        }
    }
    ocupados
}
