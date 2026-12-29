const LARGO: usize = 4;

fn limpiar_marco(memoria: &mut [u8], marco: usize) {
    let desde = marco * LARGO;
    for i in desde..desde + LARGO {
        memoria[i] = 0;
    }
}