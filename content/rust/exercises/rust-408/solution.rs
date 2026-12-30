fn camino_mas_largo(se_entra_desde: &[usize]) -> usize {
    let mut hacia_abajo = vec![0; se_entra_desde.len()];
    let mut mas_largo = 0;
    for cuarto in (1..se_entra_desde.len()).rev() {
        let anterior = se_entra_desde[cuarto];
        let por_aca = hacia_abajo[cuarto] + 1;
        mas_largo = mas_largo.max(hacia_abajo[anterior] + por_aca);
        hacia_abajo[anterior] = hacia_abajo[anterior].max(por_aca);
    }
    mas_largo
}
