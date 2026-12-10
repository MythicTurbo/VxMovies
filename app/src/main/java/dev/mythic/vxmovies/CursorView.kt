package dev.mythic.vxmovies

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.view.View

/** The on-screen mouse pointer the remote's arrow keys move around. It draws only; it never takes input. */
class CursorView(context: Context) : View(context) {

    var cx = -1f
        private set
    var cy = -1f
        private set
    var shown = true
        private set

    private var clicking = false
    private val d = resources.displayMetrics.density

    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; style = Paint.Style.FILL }
    private val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFF111111.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 1.4f // in the arrow's own units, before scaling
        strokeJoin = Paint.Join.ROUND
    }
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x88E5484D.toInt(); style = Paint.Style.FILL }

    // A classic arrow pointer with its tip at (0, 0).
    private val arrow = Path().apply {
        moveTo(0f, 0f)
        lineTo(0f, 22f)
        lineTo(5.5f, 17f)
        lineTo(9.5f, 26f)
        lineTo(13f, 24.5f)
        lineTo(9f, 15.8f)
        lineTo(16f, 15.8f)
        close()
    }

    init {
        isClickable = false
        isFocusable = false
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        if (cx < 0) {
            cx = w / 2f
            cy = h / 2f
        } else {
            cx = cx.coerceIn(0f, w - 1f)
            cy = cy.coerceIn(0f, h - 1f)
        }
    }

    fun moveTo(x: Float, y: Float) {
        cx = x
        cy = y
        invalidate()
    }

    fun press(down: Boolean) {
        clicking = down
        invalidate()
    }

    fun fade(show: Boolean) {
        if (shown == show) return
        shown = show
        animate().alpha(if (show) 1f else 0f).setDuration(if (show) 120L else 400L).start()
    }

    override fun onDraw(canvas: Canvas) {
        if (cx < 0) return
        if (clicking) canvas.drawCircle(cx, cy, 14 * d, ring)
        canvas.save()
        canvas.translate(cx, cy)
        canvas.scale(d * 1.25f, d * 1.25f)
        canvas.drawPath(arrow, fill)
        canvas.drawPath(arrow, edge)
        canvas.restore()
    }
}
