fn interrumpir(registros: &mut [u8; 4], numero: u8) -> u8 {
    let guardados = *registros;
    let resultado = atender_timbre(registros, numero);
    *registros = guardados;
    resultado
}

// Ya está hecha: atiende el timbre. Hace sus cuentas en los registros, y no cuida lo que había.
fn atender_timbre(registros: &mut [u8; 4], numero: u8) -> u8 {
    registros[0] = numero;
    registros[1] = numero;
    registros[2] = registros[0] + registros[1];
    registros[3] = 0;
    registros[2]
}