package dev.mythic.vxmovies

import android.content.Context

/** Ad and tracker hosts whose requests get an empty answer, from skin/adhosts.txt (shared with the Windows app). */
object AdBlock {

    @Volatile
    private var hosts: Set<String> = emptySet()

    fun load(context: Context) {
        if (hosts.isNotEmpty()) return
        hosts = context.assets.open("adhosts.txt").bufferedReader().useLines { lines ->
            lines.map { it.substringBefore('#').trim().lowercase() }.filter { it.isNotEmpty() }.toHashSet()
        }
    }

    fun blocks(host: String): Boolean {
        var h = host.lowercase()
        while (true) {
            if (h in hosts) return true
            val dot = h.indexOf('.')
            if (dot < 0 || dot == h.lastIndexOf('.')) return false
            h = h.substring(dot + 1)
        }
    }
}
