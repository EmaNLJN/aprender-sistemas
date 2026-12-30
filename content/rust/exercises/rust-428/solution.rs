use std::collections::HashSet;

fn marcos_compartidos(uno: &[u32], otro: &[u32]) -> usize {
    let mut sin_contar: HashSet<u32> = uno.iter().copied().filter(|&marco| marco != 0).collect();
    otro.iter().filter(|marco| sin_contar.remove(marco)).count()
}
