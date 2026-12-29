fn a_donde(tabla: &[u32], numero: usize) -> Option<u32> {
    if numero >= tabla.len() || tabla[numero] == 0 {
        return None;
    }
    Some(tabla[numero])
}